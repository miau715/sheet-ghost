# Sheet Ghost

A static Mastodon web client whose look and features follow the Mastodon 4 web interface.
Sign in to your own server with OAuth (PKCE); everything runs in the browser and talks to
your server's API and streaming API directly. No backend.

## Run locally

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run build      # static site in dist/
npm run preview    # serve dist/ at http://localhost:4173
```

Open the page, type your server (for example `mastodon.social`) and authorise the app on
the server's page. The app registers itself on that server the first time, using the
current page URL as the OAuth redirect URI. `dist/` can be served from any static host
(paths are relative; routing uses the URL hash).

## Structure

```
src/
  styles/        design tokens (tokens.css), breakpoints (media.css), base and shared text styles
  components/    shared UI components, each with its own CSS file
  columns/       column blocks (timelines, notifications, profile, thread, explore, search, lists…)
  app/           app shell: layouts, navigation panel, compose form, login, dialogs
  api/           REST client, OAuth PKCE, streaming WebSocket
  store/         session, entity caches, compose state, saved layout
  lib/           router, i18n (zh-TW strings), HTML sanitising, formatting
tests/           unit tests
```

### Layout blocks

Every screen is a *column block* registered in `src/app/columns.js` (`COLUMN_TYPES` +
`ROUTES`). The saved layout (`localStorage` key `sg.layout`) is a list of
`{ id, type, params }`; column settings (show boosts, only media, notification filter…)
are stored in `params`. Two modes:

- **Single column** – compose panel, one routed column, navigation panel.
- **Advanced** – compose drawer plus the pinned columns side by side; the current route opens
  as an extra column at the end. Columns can be pinned, moved and removed from each column's
  settings panel or from *排版設定*.

### Styling rules

Colours, sizes, spacing, radii, shadows and breakpoints come from `src/styles/tokens.css`
and `src/styles/media.css`. Components define their own appearance; pages only place them.
No CSS or source is copied from Mastodon (AGPL). Icons are Material Symbols (Apache-2.0).
