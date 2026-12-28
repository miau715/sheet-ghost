# Sheet Ghost

[繁體中文](README.zh-TW.md) · English

A Mastodon web client that runs entirely in your browser. It has the features of the
official Mastodon web app, with a layout and look you can make your own.

There is no Sheet Ghost server: the page is a static site, and everything goes directly
between your browser and your own Mastodon server.

## Features

- **Everything you use on the web app**: home, notifications, explore and trending,
  local and federated timelines, private mentions, bookmarks, favourites, lists, followed
  hashtags, search, profiles and threads; posting with media, polls, content warnings,
  visibility and language; edit history, translation, reports, mutes and blocks.
  Updates arrive live through the streaming API.
- **Your own layout**: a single column with side panels, or the multi-column advanced
  interface. Choose what each side panel holds and in what order (drag, or use the arrow
  keys), keep some items at the bottom of a panel, set the width of the single column or
  of each column.
- **Your own look**: colour scheme, theme colour, background tint, contrast, font, icon
  set, corner radius, avatar shape, post layout and more. "Mastodon 4" and "Mastodon 5"
  presets fill in every option at once; each one can then be changed on its own.
- **Emoji picker** with your server's custom emoji, all Unicode emoji by category, skin
  tones, search in your language and the emoji you use most.
- **Notifications**: an unread badge, and desktop notifications while the page is in the
  background, for the kinds you pick.
- **Settings import and export**: your settings are kept in the browser and can be saved
  to a file to use in another browser. Sign-in details are never included.
- **Interface languages**: Traditional Chinese, English and Japanese, following your
  browser unless you pick one.

## Using it

Open the page, enter your server (for example `mastodon.social`) and approve Sheet Ghost
on your server's page. The first time, Sheet Ghost registers itself as an app on that
server, using the page's address as the sign-in return address.

Settings are under **Appearance and layout** in the navigation.

## Privacy

- Your account, posts and media travel only between this page and your Mastodon server (and
  wherever it keeps media). Beyond that, the page connects only to the Cloudflare services
  listed below.
- Your sign-in token and settings are stored in this browser's local storage. Signing out
  revokes the token on your server and removes it from the browser.
- Desktop notifications are shown by your browser and need its permission.
- Only feedback you choose to send through the feedback form reaches the developer: it is
  emailed by a small Cloudflare Worker ([worker/](worker/README.md)) that stores nothing.
  The spam check (Cloudflare Turnstile) loads only when you open the form.
- The official site (sheet-ghost.sksp.diy) counts visits with Cloudflare Web Analytics: no
  cookies and nothing stored in the browser, only that the page was opened, with rough details
  such as browser and country. The part of the address after "#" (which server, account or
  post you are looking at) is not sent. Copies you host yourself count nothing by default.

## Hosting your own copy

```sh
npm install
npm run build      # static site in dist/
```

`dist/` can be served from any static host, including a sub-path: paths are relative and
pages use the URL hash, so no server rules are needed. Sign-in uses the address the page
is served from, so each copy registers its own app on each server.

To publish on GitHub Pages, use the included workflow (`.github/workflows/deploy.yml`): in
the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. Every push to
`main` is then tested, built and published.

## Development

```sh
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run preview    # serve dist/ at http://localhost:4173
```

Built with [Vite](https://vite.dev) and [Preact](https://preactjs.com). How the code is
organised and the styling rules are in [docs/development.md](docs/development.md).

## License

The source code is under the [MIT License](LICENSE): you can use it, change it and publish
your own version. The name "Sheet Ghost" and its logo are not covered by the license, so a
version you publish needs its own name and icons. See [TRADEMARKS.md](TRADEMARKS.md).

## Credits

Sheet Ghost is not affiliated with Mastodon gGmbH. No Mastodon source code or styles are
used; it is built on Mastodon's public API.

- Icons: [Material Symbols](https://github.com/google/material-design-icons) (Apache-2.0)
  and [Phosphor](https://phosphoricons.com) (MIT)
- Fonts: [Roboto](https://fonts.google.com/specimen/Roboto) and [Inter](https://rsms.me/inter/)
  (SIL Open Font License 1.1), via Fontsource
- Emoji data: [emojibase-data](https://emojibase.dev) (MIT), with names from Unicode CLDR
- HTML sanitising: [DOMPurify](https://github.com/cure53/DOMPurify) (Apache-2.0 or MPL-2.0)
