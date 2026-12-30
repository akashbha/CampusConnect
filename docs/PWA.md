# Progressive web app

The production build generates `dist/sw.js` from the built public assets. Run `npm run build` before `npm run test:pwa` or serving the app. The service worker is deliberately disabled in Vite development mode.

## Installation and updates

- Serve the app over HTTPS, or use localhost for testing. The manifest and icons are in `public/`.
- Use **Install Campus Connect** in Settings or the landing page footer. On iPhone and iPad, open Safari, choose Share, then Add to Home Screen.
- A new build waits for the user to select **Reload to update**. Save any unfinished work first. Other open tabs can continue using the previous build's cached assets.
- Serve `/sw.js` without long-lived HTTP caching. Keep the worker, manifest and offline page available at the root of the frontend origin.

## Offline behavior

The worker caches only public build assets. API responses, Socket.IO traffic and user uploads are never added to its cache. A failed page navigation shows the offline page with a retry button. An already open page shows an offline notice; changes still require a connection to save.

## Verification

Run `npm run build`, `npm run test:pwa` and `npm run test:bootstrap`. Test installation, launch, offline retry and updates on real Android and iOS devices before release. Browser support and installation menus vary.

For a fresh production SQLite database, set `CAMPUS_CONNECT_DATABASE` and leave `CAMPUS_CONNECT_DATA_FILE` unset to initialize an empty campus store. Provision the first administrator with `npm run create-admin -- --create ...` while the server is stopped because the application holds the database lock. Use the same database path when starting the server.
