# AI Resume Pro

可部署於 GitHub Pages 的繁體中文 AI 履歷平台，搭配 Cloudflare Workers 安全代理 OpenAI API。

## 專案結構

```text
ai-resume-pro/
├── index.html
├── styles.css
├── app.js
├── README.md
└── worker/
    ├── index.js
    └── wrangler.toml
```

## UI 設計

採用深藍側邊導覽、霧白工作區、藍色漸層主視覺與卡片式模組入口。表單、分析結果、履歷預覽及手機版導覽均有一致的間距、狀態與互動樣式。

## 功能

1. 履歷健檢：PDF / DOCX / TXT 匯入、內容分析
2. AI 履歷撰寫：STAR 架構、成果敘述與追問
3. 職缺匹配：技能比對、關鍵字與職能差距
4. 經歷轉譯：可轉移技能與跨領域履歷表述
5. 履歷產生器：即時預覽、瀏覽器列印／另存 PDF
6. AI 面試教練：回答架構、回饋與追問

## 重要安全原則

- **不要把 OpenAI API Key 放進 `app.js`、HTML、GitHub Repository 或任何前端程式碼。**
- API Key 僅設定在 Cloudflare Worker Secret。
- GitHub Pages 是靜態網站，不能自行保護放在前端的金鑰，因此使用 Worker 作為 API 代理。
- 使用者履歷會在本機瀏覽器暫存；點擊 AI 分析時，履歷文字會傳送到你設定的 Worker，再轉送 OpenAI。請在正式公開前補上隱私權政策與資料處理告知。
- 本範例未實作登入、使用者身分驗證、付費額度或完整濫用防護。公開提供服務前，應加上 Cloudflare Turnstile、速率限制、用量上限及必要的資料保護措施。

---

## A. 部署前端到 GitHub Pages

1. 在 GitHub 建立 Repository，例如 `ai-resume-pro`。
2. 將 `index.html`、`styles.css`、`app.js`、`README.md` 上傳至 Repository 根目錄。
3. 開啟 Repository 的 **Settings → Pages**。
4. 在 **Build and deployment** 選擇 **Deploy from a branch**。
5. Branch 選 `main`，資料夾選 `/ (root)`，按 Save。
6. 等待 GitHub Pages 部署完成。網址通常是：
   - `https://你的帳號.github.io/ai-resume-pro/`
   - 若 Repository 名稱是 `你的帳號.github.io`，網址則是 `https://你的帳號.github.io/`

GitHub Pages 網址可能需要數分鐘才會生效。

## B. 部署 Cloudflare Worker（安全 API）

### 1. 建立 Worker

1. 登入 Cloudflare Dashboard。
2. 進入 **Workers & Pages**。
3. 建立 Worker，名稱例如 `ai-resume-pro-api`。
4. 選擇編輯程式碼，將 `worker/index.js` 全部貼上並部署。

也可以在本機安裝 Node.js 與 Wrangler 後執行：

```bash
cd worker
npm install -g wrangler
wrangler login
wrangler deploy
```

### 2. 設定 API Key Secret

在 `worker` 目錄執行：

```bash
wrangler secret put OPENAI_API_KEY
```

依提示貼上你的 OpenAI API Key。金鑰只會存於 Worker Secret，不要寫進程式碼。

### 3. 設定允許的網站來源

在 Cloudflare Worker 的 Settings → Variables and Secrets，設定：

- `OPENAI_MODEL`：`gpt-4.1-mini`（可依帳戶可用模型調整）
- `ALLOWED_ORIGIN`：你的 GitHub Pages **Origin**，例如 `https://yourname.github.io`

注意：Origin 不包含 repository 子路徑，也不包含結尾 `/`。如果你使用自訂網域，填入自訂網域的 origin。請勿為了方便長期設成 `*`。

若使用 Wrangler，請編輯 `worker/wrangler.toml` 中的 `ALLOWED_ORIGIN`，然後重新部署：

```bash
wrangler deploy
```

### 4. 設定前端 Worker 網址

部署成功後會得到 Worker URL，例如：

`https://ai-resume-pro-api.your-subdomain.workers.dev`

打開根目錄的 `app.js`，找到：

```js
const API_URL = "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev";
```

換成你的 Worker URL，再 commit / push 到 GitHub。

### 5. 測試

- 開啟 GitHub Pages 網站。
- 貼上測試履歷文字。
- 點擊「AI 分析履歷」。
- 若看到 CORS 錯誤，請確認 `ALLOWED_ORIGIN` 與瀏覽器網址的 origin 完全一致。
- 若顯示 API Key 未設定，請確認 Worker Secret 名稱為 `OPENAI_API_KEY`。
- 若 AI 回傳模型錯誤，請確認 `OPENAI_MODEL` 是你的 API 帳戶可用的模型。

---

## C. 本機預覽

不要直接用 `file://` 開啟，建議在專案根目錄執行：

```bash
python -m http.server 8000
```

瀏覽器開啟 `http://localhost:8000`。若要從本機測試 Worker，須把 `http://localhost:8000` 加入 Worker 的 `ALLOWED_ORIGIN`，測試完成後再移除。

## D. 後續正式上線前建議

- 增加隱私權政策、服務條款及資料刪除說明。
- 加入 Cloudflare Turnstile 與每 IP／每使用者速率限制。
- 設定每日 API 預算與用量告警。
- 加入後端輸入長度限制、記錄最小化與錯誤監控。
- 若要支援多位使用者的雲端履歷保存，需另建登入與資料庫，不應只依賴 localStorage。
- PDF/DOCX 解析採瀏覽器端第三方函式庫；掃描型 PDF 可能無法抽取文字，需 OCR 才能辨識。

## E. 目前版本限制

- 不包含會員登入、雲端同步、多人權限或付款功能。
- 履歷產生器使用瀏覽器列印功能另存 PDF，非專業排版引擎。
- ATS 分析是 AI 依提供文字進行的參考比對，不等同企業內部 ATS 系統評分。
- AI 產出需由使用者核實，不能直接視為真實工作成果或保證錄取。
