# Sheet Ghost: development notes

How the code is organised and the rules it follows. For what the app does, see the
[README](../README.md).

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

### Build settings

Optional; each is a repository variable (Settings → Secrets and variables → Actions →
Variables) passed to the build by `.github/workflows/deploy.yml`, or a `VITE_…` line in
`.env.local`. Left empty, the feature is off, so a fork sends nothing to this project.

| Variable | Build setting | What it turns on |
|---|---|---|
| `FEEDBACK_URL`, `TURNSTILE_SITE_KEY` | `VITE_FEEDBACK_URL`, `VITE_TURNSTILE_SITE_KEY` | The feedback form ([worker/README.md](../worker/README.md)) |
| `CF_ANALYTICS_TOKEN` | `VITE_CF_ANALYTICS_TOKEN` | Visit counting with Cloudflare Web Analytics (`src/lib/analytics.js`) |
| `SITE_URL` | `VITE_SITE_URL` | Link-preview address and share image (`og:url`, `og:image`; `siteMetaPlugin` in `vite.config.js`). The image is `public/og-image.png`, a 1200×630 screenshot of `docs/og-image/og-image.html` |

For the token: Cloudflare dashboard → Web Analytics → Add a site → the site's hostname →
the JavaScript snippet (the site is not proxied by Cloudflare, so automatic setup does not
apply); the token is the `"token"` value in the snippet. Only page loads are counted
(`spa: false`): pages differ only after the `#`, which the beacon does not report. The
return from signing in is not counted, since its address carries the sign-in code.

## Structure

```
src/
  styles/        design tokens (tokens.css), appearance overrides (appearance/), breakpoints (media.css),
                 base and shared text styles
  components/    shared UI components, each with its own CSS file
  columns/       column blocks (timelines, notifications, profile, thread, explore, search, lists…)
  app/           app shell: layouts, side panels, compose form, login, dialogs
  api/           REST client, OAuth PKCE, streaming WebSocket
  store/         session, entity caches, compose state, saved layout and appearance
  lib/           router, i18n (Traditional Chinese, English and Japanese strings), HTML sanitising, formatting
tests/           unit tests
```

### Layout blocks

Every screen is a *column block* registered in `src/app/columns.js` (`COLUMN_TYPES` +
`ROUTES`). The saved layout (`localStorage` key `sg.layout`) is a list of
`{ id, type, params }`; column settings (show boosts, only media, notification filter…)
are stored in `params`. Two modes:

- **Single column** – left panel, one routed column, right panel.
- **Advanced** – drawer plus the pinned columns side by side; the current route opens
  as an extra column at the end. Columns can be pinned, moved and removed from each column's
  settings panel or from *外觀與排版*.

The side panels (left / right in single-column mode, the drawer in advanced mode) are lists of
blocks the user picks in *外觀與排版* (`panels` in `sg.layout`): links, search, the account,
compose, lists, followed hashtags, footer links, separators… The same block may appear more
than once. A panel may have a bottom area (a `bottomArea` marker in the list): the blocks
after it sit at the bottom of the panel. Each panel is edited in its own dialog, where blocks
are put in order by dragging (or with the arrow keys on the drag handle).
`src/app/SidePanel.jsx` draws them. Where only one panel fits (tablet width), the one
with the compose block is shown, with the other panel's blocks below its own. If no panel on screen leads to *外觀與排版*, a link to it is
added. The mobile menu page is a fixed list.

### Appearance

*外觀與排版* has independent appearance options, saved under `sg.appearance`
(`src/store/appearance.js`): colour scheme, base palette, contrast, accent colour, font,
icon set, corner radius, navigation link style, multi-column frame, post layout, column header
and wording. "Mastodon 4" and "Mastodon 5" are only presets that fill in every option and the
side panels; each can then be changed on its own.

- Visual options become `data-*` attributes on `<html>`; the files in
  `src/styles/appearance/` give the tokens other values for them. Components only read tokens.
- Structural options (navigation link style, multi-column frame, post layout, column header)
  are modifier classes or props on the same shared components (`StatusCard`, `ActionBar`,
  `Column`, `SidePanel`).
- Icon sets live in `src/components/icons/` under the same names; only the chosen set is
  downloaded.
- Interface languages: Traditional Chinese (Taiwan), English and Japanese, in
  `src/lib/messages.<lang>.js`; "auto" follows the browser (English when none of its
  languages are available). Each language's Mastodon 5 file (`messages.<lang>.m5.js`)
  overrides only the renamed terms. A `key.one` message is used when the count is 1.
  A test checks that every language has every message with the same placeholders.

### Styling rules

Colours, sizes, spacing, radii, shadows and breakpoints come from `src/styles/tokens.css`
(plus the appearance overrides) and `src/styles/media.css`. Components define their own
appearance; pages only place them. No CSS or source is copied from Mastodon (AGPL); the
Mastodon 4.7 and Mastodon 5 colours were measured from screenshots. Third-party assets: Material Symbols
(Apache-2.0), Phosphor icons (MIT), Roboto and Inter fonts (SIL OFL 1.1),
emojibase-data (MIT; emoji names from Unicode CLDR) for the picker's Unicode emoji, which
load on demand the first time the picker opens.
