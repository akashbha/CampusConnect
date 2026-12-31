# Campus Connect pilot release

## Local verification

Use Node 22.15 or newer. From the project root, run:

```sh
npm ci
npm run lint
npm run build
npm test
npm run test:pwa
```

The full test suite includes account, onboarding, database recovery, socket and production bootstrap checks. PWA tests require the production build. SQLite may print an experimental feature warning on Node 22.

## Before inviting students

- Choose a host with persistent storage and HTTPS. Run one application process per SQLite database. Set the environment variables in [Production readiness](PRODUCTION_READINESS.md), including distinct JWT secrets and the institutional email domain. Keep credentials out of Git.
- With the server stopped, provision the first administrator against the same database path the server will use. Follow the production guide. Leave the demo data import unset for a fresh campus.
- Check `/api/health` and `/api/health/ready` over HTTPS. Test student verification, faculty invitations and password recovery with authorized inboxes using the real mail provider.
- Verify a backup and rehearse restoration on a separate database following the production guide. Keep an encrypted backup off the host and assign responsibility for regular backups.
- On Android and iPhone, install from the browser, launch from the home screen, test offline navigation and retry, and verify the update prompt after a new deployment. See [PWA verification](PWA.md).
- With a small authorized pilot group, check chat, photo uploads and role permissions. Monitor errors and storage usage before expanding access.

## Release decision

Local checks do not establish live mail delivery, device compatibility or production capacity. Record the results above before opening access to the full campus. Roll back using the host's previous build and the documented database recovery procedure if needed.
