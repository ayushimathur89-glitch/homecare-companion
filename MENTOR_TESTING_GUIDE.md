# HomeCare Companion — Fellowship Mentor Testing Guide

## Application URLs
- **Local Development:** `http://localhost:5173` (API: `http://localhost:8000`)
- **Production (Render Blueprint):** `https://<your-render-static-site>.onrender.com` (API: `https://<your-render-api>.onrender.com`)

---

## Main Features
1. **Landing & Authentication:** Email/password and Google OAuth (via Supabase Auth), plus an illustrative dashboard preview.
2. **Guided Onboarding (`/app/onboarding`):** 5-step setup for home type, BHK configuration, appliances, household preferences, and optional initial service history.
3. **Home Dashboard (`/app`):** Live counts, overdue/upcoming reminders, recent service activity, quick actions, and a prominent **Prepare my next service** CTA.
4. **Home Service Vault (`/app/vault`) & Add Service (`/app/services/new`):** Searchable, filterable service records with exact or approximate dates, detail modal, warranty tracking, and **Organise with AI** natural-language extraction.
5. **AI Maintenance Planner (`/app/planner`):** Evidence-grounded suggestions (max 5 at a time) distinguishing *Based on customer records*, *General maintenance guidance*, and *Requires customer confirmation*, with accept, edit-and-convert, and dismiss actions.
6. **Reminders (`/app/reminders`):** **Upcoming**, **Due soon**, **Overdue**, **Postponed**, and **Completed** tabs in both **List** and **Calendar** views.
7. **Service Brief Generator (`/app/brief`):** Generates a provider-neutral brief with optional history inclusion, in-place editing, clipboard copy, and optional saving to your account.
8. **Home Profile (`/app/home`) & Settings/Privacy (`/app/settings`):** Manage homes, appliances, personal details, clearly labelled demo data, JSON export, individual record deletion, and full account data deletion.

---

## Suggested Mentor Test Journey (~10 minutes)

1. **New User & Onboarding:**
   - Sign up on `/auth?mode=signup` (or use Google sign-in if enabled).
   - Visit `/app/onboarding`, choose *Apartment*, enter *2 BHK*, select *AC* and *Water Purifier*, add a preference note (e.g. *"Pet-friendly products only"*), and finish to land on `/app`.
   - Confirm empty states render cleanly with `0` services and `0` reminders.
2. **Service History & AI Extraction:**
   - Click **Add service** (`/app/services/new`).
   - Paste: *"Had my AC serviced around April. The technician cleaned the filters and checked cooling."* and click **Organise with AI**.
   - Confirm approximate date is preserved (not converted to a fake exact date) and missing details are flagged. Edit the title if desired and save.
   - Refresh `/app/vault` and open the service card to confirm persistence.
3. **AI Maintenance Plan:**
   - Open `/app/planner` and click **Generate maintenance plan**.
   - Verify suggestions explain their reasoning and show their evidence basis badge.
   - Dismiss one suggestion, then click **Edit & convert** on another, adjust the due date and description, and save as a reminder.
4. **Reminders (List & Calendar):**
   - Open `/app/reminders`. Edit a reminder's date, postpone it (`+7d`), switch to **Calendar** view to inspect it, and mark it **Done**.
   - Return to `/app` and confirm dashboard counts updated.
5. **Service Brief Generator:**
   - Open `/app/brief`. Enter *"AC is making a rattling noise"*, keep **Include relevant previous service history** checked, and generate the brief.
   - Click **Edit** to tweak a question, click **Copy**, and optionally **Save to account**. Confirm no booking or messaging action is triggered.
6. **Privacy & Data Controls:**
   - Open `/app/settings`, test **Export my data (JSON)**, delete an individual record, or test **Delete all account data**, then **Sign out** and confirm `/app` redirects to `/auth`.
7. **Mobile Responsiveness:**
   - Resize browser to `375px` width (or open DevTools mobile view) and verify bottom navigation, cards, forms, and zero horizontal overflow.

---

## Known Limitations (MVP)
- **No automatic push/email notifications:** Reminders are surfaced in-app on the Dashboard, Reminders List, and Calendar. An extensible `NotificationChannel` interface is in place for future email/push delivery.
- **No file/invoice uploads:** Deliberately disabled in the MVP to avoid collecting sensitive documents or addresses.
- **AI optionality:** If `OPENAI_API_KEY` is not set on the server, the app transparently uses its rule-based engine (`source: "rules"`) for maintenance planning and service briefs, and a client-side parser for quick capture.
- **Local test DB:** Automated backend tests run against SQLite in this local environment because PostgreSQL is not installed locally; run `alembic upgrade head` against your target PostgreSQL database on Render/Supabase.

---

## Privacy & Product Restrictions
HomeCare Companion **strictly never**:
- Books any service on a user's behalf.
- Messages Urban Company or any service professional.
- Accesses Urban Company customer accounts or scrapes Urban Company.
- Creates subscriptions, memberships, discounts, or coupons.
- Automatically creates reminders or performs actions without explicit user confirmation.
- Collects street addresses, phone numbers, invoices, or booking screenshots.
