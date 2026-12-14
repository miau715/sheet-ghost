# Sheet Ghost name and logo

繁體中文說明在下方。

The source code of Sheet Ghost is licensed under the [MIT License](LICENSE): you are welcome
to use it, change it and publish your own version.

The MIT License does **not** cover the name "Sheet Ghost" or the Sheet Ghost logo. The logo
files are:

- `public/icon.svg`
- `public/favicon.ico`
- `public/apple-touch-icon.png`
- `public/icon-192.png`, `public/icon-512.png`, `public/icon-mask.png`

All rights to the name and the logo are reserved. You may use the name to refer to this
project (for example, "based on Sheet Ghost" or "a fork of Sheet Ghost"), but a version you
publish must not be called Sheet Ghost or use its logo, so that nobody takes it for this
project or thinks this project endorses it.

## If you publish a fork

Give it another name and other icons. The name appears in:

- `index.html` (`<title>`) and `public/manifest.webmanifest`
- `src/api/auth.js` (`APP_NAME`, the app name your users see on their server)
- the login page title (`src/app/Login.jsx`) and the messages that mention it
  (`src/lib/messages.*.js`)
- the settings file format (`BACKUP_FORMAT` in `src/store/settingsBackup.js`)

---

# Sheet Ghost 名稱與圖示

Sheet Ghost 的原始碼以 [MIT 授權](LICENSE)釋出：歡迎使用、修改，並發布你自己的版本。

MIT 授權**不包含**「Sheet Ghost」這個名稱和 Sheet Ghost 的圖示。圖示檔案是上面列出的
`public/` 裡那幾個檔案。

名稱和圖示保留所有權利。你可以用這個名稱來指稱本專案（例如「以 Sheet Ghost 為基礎」、
「Sheet Ghost 的分支」），但你發布的版本不能叫做 Sheet Ghost，也不能使用它的圖示，以免
讓人誤以為是本專案，或以為本專案認可它。

發布分支版本時，請換一個名稱和圖示；名稱出現的位置列在上方 "If you publish a fork" 一節。
