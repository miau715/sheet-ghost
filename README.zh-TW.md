# Sheet Ghost

繁體中文 · [English](README.md)

完全在瀏覽器裡執行的 Mastodon 網頁用戶端。提供官方網頁版的功能，版面和外觀可以照自己的習慣調整。

Sheet Ghost 沒有自己的伺服器：網頁本身是靜態網站，所有資料都直接在你的瀏覽器和你的 Mastodon 伺服器之間傳送。

## 功能

- **官方網頁版常用的功能都有**：首頁、通知、探索與熱門、本站與聯邦時間軸、私訊、書籤、最愛、列表、已跟隨的主題標籤、搜尋、個人檔案和討論串；發嘟可以附媒體、投票、內容警告，設定可見範圍和語言；也有編輯記錄、翻譯、檢舉、靜音和封鎖。新內容透過串流 API 即時更新。
- **版面自己排**：單欄加左右側欄，或多欄的進階網頁介面。每個側欄要放哪些項目、怎麼排列都能自己決定（拖拉或用方向鍵），也可以把項目放在側欄底部；單欄的寬度和每個欄位的寬度都能調整。
- **外觀自己選**：配色、主題色、底色、對比、字型、圖示、圓角、頭像形狀、嘟文排版等。「Mastodon 4」和「Mastodon 5」兩組預設值可以一次填好所有選項，之後每一項都能再單獨調整。
- **表情選擇器**：伺服器的自訂表情、依分類排列的所有 Unicode emoji、膚色選擇、用介面語言搜尋，以及最常使用的表情。
- **通知**：未讀數量標示；頁面不在前景時，可以用瀏覽器的桌面通知提醒你，要提醒哪些種類可以自己選。
- **設定匯入與匯出**：設定存在瀏覽器裡，可以存成檔案帶到其他瀏覽器使用。檔案裡不含登入資訊。
- **介面語言**：繁體中文、English、日本語，預設跟瀏覽器設定一致，也可以自己指定。

## 使用方式

打開網頁，輸入你所在的伺服器（例如 `mastodon.social`），然後在伺服器的頁面上授權 Sheet Ghost。第一次使用時，Sheet Ghost 會在那個伺服器上註冊成一個應用程式，並以目前網頁的網址作為登入後返回的網址。

設定都在導覽列的「外觀與排版」裡。

## 隱私

- 你的帳號、嘟文和媒體只在這個網頁和你的 Mastodon 伺服器（以及它存放媒體的位置）之間傳送。除此之外，網頁只會連到下面列出的 Cloudflare 服務。
- 登入權杖和設定存在這個瀏覽器的本機儲存空間裡，登出時會在伺服器上撤銷權杖，並從瀏覽器刪除。
- 桌面通知由瀏覽器顯示，需要你允許瀏覽器的通知權限。
- 只有你主動透過意見回饋表單送出的內容會寄給開發者：由一個不儲存任何資料的 Cloudflare Worker 寄出（[worker/](worker/README.md)）。防機器人驗證（Cloudflare Turnstile）只在打開表單時才載入。
- 官方網站（sheet-ghost.sksp.diy）用 Cloudflare Web Analytics 計算有多少人打開網頁：不使用 cookie，也不在瀏覽器裡存任何東西，只記錄網頁被打開的次數，以及瀏覽器、國家這類大略資訊。網址 # 之後的部分（你在看哪個伺服器、帳號或嘟文）不會送出。自行架設的副本預設不計算。

## 自行架設

```sh
npm install
npm run build      # 靜態網站輸出到 dist/
```

`dist/` 可以放在任何靜態網站主機上，也可以放在子路徑底下：檔案路徑都是相對路徑，頁面切換用網址的 # 後段，所以不需要設定伺服器的轉址規則。登入時會用網頁所在的網址，所以每個架設的副本會在每個伺服器上各自註冊應用程式。

要發布到 GitHub Pages，可以使用專案附的自動部署設定（`.github/workflows/deploy.yml`）：在儲存庫的 **Settings → Pages** 把 **Source** 設成 **GitHub Actions**，之後每次推送到 `main` 都會自動測試、建置並發布。

## 開發

```sh
npm run dev        # http://localhost:5173
npm test           # 單元測試（Vitest）
npm run preview    # 在 http://localhost:4173 預覽 dist/
```

使用 [Vite](https://vite.dev) 和 [Preact](https://preactjs.com) 開發。程式架構和樣式規則寫在 [docs/development.md](docs/development.md)（英文）。

## 授權

原始碼以 [MIT 授權](LICENSE)釋出：可以自由使用、修改，並發布你自己的版本。「Sheet Ghost」這個名稱和圖示不在授權範圍內，你發布的版本需要使用自己的名稱和圖示。詳見 [TRADEMARKS.md](TRADEMARKS.md)。

## 致謝

Sheet Ghost 跟 Mastodon gGmbH 沒有關係。專案沒有使用 Mastodon 的原始碼或樣式，只透過 Mastodon 公開的 API 運作。

- 圖示：[Material Symbols](https://github.com/google/material-design-icons)（Apache-2.0）和 [Phosphor](https://phosphoricons.com)（MIT）
- 字型：[Roboto](https://fonts.google.com/specimen/Roboto) 和 [Inter](https://rsms.me/inter/)（SIL Open Font License 1.1），透過 Fontsource 提供
- 表情資料：[emojibase-data](https://emojibase.dev)（MIT），名稱來自 Unicode CLDR
- HTML 過濾：[DOMPurify](https://github.com/cure53/DOMPurify)（Apache-2.0 或 MPL-2.0）
