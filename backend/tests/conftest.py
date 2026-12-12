import os
import sys
import tempfile
import time
import uuid
from pathlib import Path

import jwt
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

_DB = Path(tempfile.gettempdir()) / f"homecare_test_{uuid.uuid4().hex}.db"
os.environ.update(
    {
        "DATABASE_URL": f"sqlite:///{_DB}",
        "SUPABASE_URL": "https://test-project.supabase.co",
        "SUPABASE_JWT_SECRET": "test-secret-that-is-long-enough-for-hs256-signing",
        "OPENAI_API_KEY": "",
        "CORS_ORIGINS": "http://localhost:5173",
    }
)

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

ISSUER = "https://test-project.supabase.co/auth/v1"
SECRET = os.environ["SUPABASE_JWT_SECRET"]


@pytest.fixture(scope="session", autouse=True)
def migrated_db():
    cfg = Config(str(ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(ROOT / "alembic"))
    command.upgrade(cfg, "head")
    yield
    _DB.unlink(missing_ok=True)


def make_token(sub=None, email="user@example.com", aud="authenticated", iss=ISSUER, exp_in=3600, secret=SECRET, role="authenticated"):
    now = int(time.time())
    payload = {"sub": sub or str(uuid.uuid4()), "email": email, "aud": aud, "iss": iss, "iat": now, "exp": now + exp_in, "role": role}
    return jwt.encode(payload, secret, algorithm="HS256")


@pytest.fixture
def client():
    return TestClient(app)


class User:
    def __init__(self, client, email):
        self.id = str(uuid.uuid4())
        self.client = client
        self.headers = {"Authorization": f"Bearer {make_token(self.id, email)}"}

    def get(self, url, **kw):
        return self.client.get(url, headers=self.headers, **kw)

    def post(self, url, **kw):
        return self.client.post(url, headers=self.headers, **kw)

    def put(self, url, **kw):
        return self.client.put(url, headers=self.headers, **kw)

    def patch(self, url, **kw):
        return self.client.patch(url, headers=self.headers, **kw)

    def delete(self, url, **kw):
        return self.client.delete(url, headers=self.headers, **kw)


@pytest.fixture
def alice(client):
    return User(client, "alice@example.com")


@pytest.fixture
def bob(client):
    return User(client, "bob@example.com")
