# 意見回饋 Worker

Sheet Ghost 的「回報問題或許願」表單會把內容送到這個 Cloudflare Worker，Worker 確認不是機器人（Turnstile）之後，透過 Cloudflare Email Routing 寄到你的信箱。Worker 不儲存任何內容。

需要的東西都在 Cloudflare 免費方案內。

## 1. 確認 Email Routing

Cloudflare 後台 → 你的網域 `sksp.diy` → **Email** → **Email Routing**：

- 確認 Email Routing 已啟用。
- **Destination addresses** 裡你的實際收件信箱狀態是 **Verified**。
- `wrangler.toml` 裡的 `MAIL_TO` 和 `destination_address` 目前填 `hello@sksp.diy`。Cloudflare 規定 Worker 只能寄到「已驗證的收件信箱」，如果部署或測試時寄不出去，就把這兩處都改成 `hello@sksp.diy` 最後轉寄到的那個信箱。
- 寄件人 `MAIL_FROM`（`feedback@sksp.diy`）不需要另外建立。

## 2. 建立 Turnstile

Cloudflare 後台左側 → **Turnstile** → **Add widget**：

- **Widget name**：`Sheet Ghost feedback`
- **Hostnames**：加入 `sheet-ghost.sksp.diy` 和 `miau715.github.io`（要在自己電腦上測試的話，再加 `localhost`）
- **Widget Mode**：Managed
- 建立後會看到 **Site Key** 和 **Secret Key**，先留著這個頁面，下面會用到。

## 3. 部署 Worker

在終端機執行（第一次會開瀏覽器請你登入 Cloudflare 並授權）：

```sh
cd worker
npx wrangler login
npx wrangler secret put TURNSTILE_SECRET   # 貼上 Turnstile 的 Secret Key
npx wrangler deploy
```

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

並在 `wrangler.toml` 的 `ALLOWED_ORIGINS` 加上 `http://localhost:5173`，重新部署 Worker。

## 進一步防止濫用（選用）

Turnstile 已經能擋掉大部分機器人。如果仍收到大量垃圾訊息，可以在 Cloudflare 後台 → 你的網域 → **Security** → **WAF** → **Rate limiting rules** 加一條規則，限制同一個 IP 對 `feedback.sksp.diy` 的請求次數，例如每 10 分鐘 5 次。
