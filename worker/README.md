# 意見回饋 Worker

網站的「回報問題或許願」表單會把內容送到這個 Cloudflare Worker，Worker 確認不是機器人（Turnstile）之後，透過 Cloudflare Email Routing 寄到你的信箱。Worker 不儲存任何內容。

這個 Worker 可以給好幾個網站共用，目前接的是 Sheet Ghost。Worker 依瀏覽器送來的來源網址（Origin），到 `wrangler.toml` 的 `PROJECTS` 查出是哪個網站，信件的寄件人名稱和主旨開頭就用那個網站的名稱，例如「[Sheet Ghost 問題回報] …」。沒有列在 `PROJECTS` 裡的網站送來的內容一律拒絕。要接上其他網站，見下方「[加入其他網站](#加入其他網站)」。

需要的東西都在 Cloudflare 免費方案內。

## 1. 確認 Email Routing

Cloudflare 後台 → 你的網域 `sksp.diy` → **Email** → **Email Routing**：

- 確認 Email Routing 已啟用。
- **Destination addresses** 裡你的實際收件信箱狀態是 **Verified**。
- `wrangler.toml` 裡的 `MAIL_TO` 和 `allowed_destination_addresses` 目前填 `hello@sksp.diy`。Cloudflare 規定 Worker 只能寄到「已驗證的收件信箱」，如果部署或測試時寄不出去，就把這兩處都改成 `hello@sksp.diy` 最後轉寄到的那個信箱。
- 寄件人 `MAIL_FROM`（`feedback@sksp.diy`）不需要另外建立。

## 2. 建立 Turnstile

Cloudflare 後台左側 → **Turnstile** → **Add widget**：

- **Widget name**：`Feedback`（所有網站共用這一個 widget）
- **Hostnames**：加入 `sheet-ghost.sksp.diy`（要在自己電腦上測試的話，再加 `localhost`）。不要加 `miau715.github.io`：那個網址只會轉到 `sheet-ghost.sksp.diy`，而且它和同帳號其他 GitHub Pages 專案是同一個來源
- **Widget Mode**：Managed
- 建立後會看到 **Site Key** 和 **Secret Key**，先留著這個頁面，下面會用到。

## 3. 部署 Worker

在終端機依序執行下面的指令，每一行都**照原樣輸入**，不要替換其中的字：

```sh
cd worker
npx wrangler login
npx wrangler secret put TURNSTILE_SECRET
npx wrangler deploy
```

- `wrangler login`：第一次會開瀏覽器，請你登入 Cloudflare 並授權。
- `wrangler secret put TURNSTILE_SECRET`：`TURNSTILE_SECRET` 是這筆機密的**名稱**，照打即可。
  - 如果問你要不要建立名為 `sheet-ghost-feedback` 的新 Worker，回答 `y`。
  - 接著出現輸入提示時，才貼上 Turnstile 的 **Secret Key**，按 Enter。貼上時畫面不會顯示任何字，這是正常的。
  - **不要**把金鑰直接寫在指令裡：那樣金鑰會留在終端機的歷史記錄裡。
- `wrangler deploy`：部署 Worker。

部署時 Cloudflare 會自動建立 `feedback.sksp.diy` 的 DNS 記錄和憑證，不需要自己加。如果 DNS 裡已經有 `feedback` 這筆記錄，請先刪掉再部署。

## 4. 把設定告訴網站

GitHub 儲存庫 → **Settings** → **Secrets and variables** → **Actions** → **Variables** 分頁 → **New repository variable**，新增兩筆：

| Name | Value |
|---|---|
| `FEEDBACK_URL` | `https://feedback.sksp.diy` |
| `TURNSTILE_SITE_KEY` | Turnstile 的 Site Key |

這兩個值本來就會出現在公開的網頁裡，不是機密，所以放在 Variables，不是 Secrets。

接著到 **Actions** 分頁重跑「Deploy to GitHub Pages」，網站就會出現回饋入口。

## 5. 測試

打開網站 → 側欄底部「Sheet Ghost：回報問題或許願」，或「外觀與排版」裡的「意見回饋」→ 填寫送出，確認信箱有收到。

## 在自己電腦上測試網站時

在專案根目錄建立 `.env.local`（不會被 git 收進去）：

```
VITE_FEEDBACK_URL=https://feedback.sksp.diy
VITE_TURNSTILE_SITE_KEY=你的 Site Key
```

並在 `wrangler.toml` 加上本機的網址，名稱可以和正式網站相同，重新部署 Worker：

```toml
[vars.PROJECTS."http://localhost:5173"]
name = "Sheet Ghost"
```

Turnstile widget 的 Hostnames 也要有 `localhost`（見第 2 步）。

## 加入其他網站

1. **`wrangler.toml`**：在 `[vars]` 底下加一段，引號裡是網站的來源網址（`https://` 加網域，結尾不加 `/`，有連接埠的話要寫上）：

   ```toml
   [vars.PROJECTS."https://other.sksp.diy"]
   name = "Other Site"
   # to = "other@example.com"   # 選用：要寄到 MAIL_TO 以外的信箱時才加
   ```

   - `name`：信件的寄件人名稱和主旨開頭。
   - `to`：選用。填了的話，這個網站的信改寄到這裡；這個信箱也要加進 `[[send_email]]` 的 `allowed_destination_addresses`，並且在 Email Routing 是 Verified（見第 1 步）。
2. **Turnstile**：在同一個 widget 的 **Hostnames** 加入這個網站的網域。Worker 會核對 Turnstile 回報的網域和來源網址相同，所以在 A 網站通過的驗證不能拿到 B 網站用。
3. 在 `worker` 資料夾執行 `npx wrangler deploy`。不用重放 `TURNSTILE_SECRET`。
4. **網站這邊**：用 Turnstile 的 Site Key 顯示驗證元件，表單送出時對 `https://feedback.sksp.diy` 發 `POST`，`Content-Type: application/json`，內容如下（限制寫在 `worker/src/feedback.js`）：

   | 欄位 | 內容 |
   |---|---|
   | `type` | `"bug"`（問題回報）或 `"wish"`（許願） |
   | `subject` | 標題，必填，最多 80 字 |
   | `message` | 內容，必填，最多 5000 字 |
   | `contact` | 選用，只接受 email，最多 200 字；有填的話會成為信件的回覆地址 |
   | `debug` | 選用，任何 JSON 物件，會附在信末；轉成文字後最多 4000 字 |
   | `token` | Turnstile 驗證通過後拿到的 token |

   回應：成功是 `200`。`403` 表示驗證沒通過（或網站沒列在 `PROJECTS`），請使用者重新驗證；`400` 內容不符合規定；`413` 內容太大；`502` 寄信失敗。Sheet Ghost 的寫法可以參考 `src/store/feedback.js` 和 `src/app/FeedbackDialog.jsx`。

## 進一步防止濫用（選用）

Turnstile 已經能擋掉大部分機器人。如果仍收到大量垃圾訊息，可以在 Cloudflare 後台 → 你的網域 → **Security** → **WAF** → **Rate limiting rules** 加一條規則，限制同一個 IP 對 `feedback.sksp.diy` 的請求次數，例如每 10 分鐘 5 次。這個限制是所有網站合計的。
