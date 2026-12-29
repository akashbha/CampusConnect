# Database and account setup

Use Node 22.15 or later. This implementation uses Node's built-in SQLite API (experimental in Node 22).

Set `CAMPUS_CONNECT_DATABASE` to an absolute path on persistent local storage. On first startup, the application imports `CAMPUS_CONNECT_DATA_FILE` (or the existing `.campus_connect_data.json` in development). The JSON source remains unchanged. Subsequent starts load SQLite. Do not delete the SQLite file to reset a live installation.

SQLite stores collection entries as individual indexed records with JSON payloads. User email uniqueness is enforced by an index. Writes use transactions, WAL, and full synchronous durability. The existing domain model remains in memory; run one application process per database. A revision check rejects conflicting writes from another process. This is not yet a fully normalized relational model or a horizontally scalable deployment.

Back up SQLite using its online backup facility or stop the application before copying the database and its WAL files. The previous JSON `.bak` mechanism is no longer used. Test restores before using a backup for recovery.

Production requires a provisioned data source for the first import, unique JWT secrets, and persistent storage. Never import the demonstration dataset as a live campus database.

## Faculty invitations and password recovery

Configure `APP_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`. Production `APP_URL` must use HTTPS. Configure `ALLOWED_EMAIL_DOMAIN` for faculty invitations. Delivery remains unavailable until SMTP is configured.

Administrators can open **Invite Faculty** in the sidebar. Invitations inherit the administrator's institution and can only create the faculty role. Invitation links expire after 48 hours; password reset links expire after 30 minutes. Both are single use and stored as hashes. Links carry the secret in the URL fragment. Password reset invalidates previously issued access and refresh tokens.

Login pages include **Forgot your password?**. The recovery response does not disclose whether an email exists. Failed invitation delivery removes the unused link and displays an error. Suspended accounts cannot recover access or issue new sessions.

Run `npx tsx scripts/test-accounts.ts` for isolated migration and account tests. SMTP delivery must also be verified against your configured provider before launch. Current automated tests validate link handling and missing-configuration states, not delivery to a real inbox.
