"""Supabase access-token verification and the ``current_user`` dependency.

Supports both Supabase signing modes:
* asymmetric keys (RS256 / ES256) verified against the project's JWKS endpoint
* the legacy shared HS256 JWT secret
The token's audience, expiry and (when SUPABASE_URL is set) issuer are checked.
"""

import logging
import uuid
from typing import Any, Dict, Optional

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import get_db
from app.models import Profile

log = logging.getLogger(__name__)
bearer = HTTPBearer(auto_error=False)
_jwks_client: Optional[jwt.PyJWKClient] = None

ASYMMETRIC_ALGS = {"RS256", "ES256"}


def _unauthorized(detail: str = "Invalid or expired session. Please sign in again.") -> HTTPException:
    return HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail, headers={"WWW-Authenticate": "Bearer"})


def _jwks() -> jwt.PyJWKClient:
    global _jwks_client
    settings = get_settings()
    if _jwks_client is None:
        _jwks_client = jwt.PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json", cache_keys=True, lifespan=3600)
    return _jwks_client


def decode_access_token(token: str) -> Dict[str, Any]:
    settings = get_settings()
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError:
        raise _unauthorized()

    alg = header.get("alg")
    issuer = f"{settings.supabase_url}/auth/v1" if settings.supabase_url else None
    options = {"require": ["exp", "sub", "aud"]}

    try:
        if alg == "HS256":
            if not settings.supabase_jwt_secret:
                raise _unauthorized("Server is not configured for HS256 tokens.")
            key: Any = settings.supabase_jwt_secret
        elif alg in ASYMMETRIC_ALGS:
            if not settings.supabase_url:
                raise _unauthorized("Server is not configured with SUPABASE_URL.")
            key = _jwks().get_signing_key_from_jwt(token).key
        else:
            raise _unauthorized()

        return jwt.decode(
            token,
            key,
            algorithms=[alg],
            audience=settings.supabase_jwt_audience,
            issuer=issuer,
            options=options,
        )
    except HTTPException:
        raise
    except jwt.PyJWTError as exc:
        log.info("Rejected access token: %s", exc)
        raise _unauthorized()


def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: Session = Depends(get_db),
) -> Profile:
    if creds is None or creds.scheme.lower() != "bearer":
        raise _unauthorized("Authentication required.")

    claims = decode_access_token(creds.credentials)
    if claims.get("role") == "anon":
        raise _unauthorized("Authentication required.")
    try:
        user_id = uuid.UUID(str(claims["sub"]))
    except (KeyError, ValueError):
        raise _unauthorized()

    email = claims.get("email")
    profile = db.get(Profile, user_id)
    if profile is None:
        meta = claims.get("user_metadata") or {}
        profile = Profile(id=user_id, email=email, display_name=(meta.get("full_name") or meta.get("name")))
        db.add(profile)
        db.commit()
    elif email and profile.email != email:
        profile.email = email
        db.commit()
    return profile
