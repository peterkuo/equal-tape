# equal-tape 專案交接

## 目標與使用情境

- 產品名稱：**捲尺等距打孔尺（Equal Tape）**
- 核心用途：掛畫、裝層板、打孔專用的實體捲尺等距計算器。輸入牆面總寬、物件數量（1–24）、單件寬度（0 為純釘子／掛鉤）、留白規則（`equal` 邊距＝間距 / `half` 邊距＝半間距 / `custom` 自訂左右留白）與掛孔模式（單孔置中／雙孔掛畫與雙孔距），在高對比純向量 SVG 實體捲尺刻度圖上直接顯示每一顆釘孔的精確累積刻度與相鄰間距。
- 裝置優先順序：全裝置可用（行動裝置單手優先，桌機寬螢幕雙欄一屏顯示）。無須特殊硬體權限，100% 離線可用。
- 版本狀態：`v001 · Beta`（`version.js` 為 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`）。

## 施工前查核與適用條件

- 查核日期：2026-12-25
- 依據規範：`webapp-kit` 最新版 `AGENTS.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md`、`docs/TASTE.md`。
- 分享按鈕歸類（R053）：本工具屬「帶參數／可分享結果的計算工具」，故將 **分享配置** 按鈕置於主頁低誤觸區，僅於 `#` 片段攜帶尺寸參數，零上傳隱私。
- R042 署名與意見箱：頂列 `v001 · Beta by TaiOne` 為可選取純文字、不可點擊；`?` 說明底部提供「查看 TaiOne 的其他應用程式 ↗」及「回報問題／建議／敲碗」（`https://peterkuo.github.io/webApps/feedback/?app=equal-tape&v=v001&lang=<lang>`），皆另開分頁且在 `offline.html` 保留並列入 `tools/verify.mjs` 與 `tools/history.mjs` 精確白名單。
- 語言與 RTL：支援完整 18 語系與 `tools/directory-names.json` 18 語系公開顯示名稱；`ar` RTL 模式下 SVG 捲尺座標強制維持 `dir="ltr"`，確保物理刻度方向正確。

## 檔案分工、資料保存、版本與快取機制

- 核心檔案：`index.html`、`style.css`、`app.js`、`locales.js`、`site.js`、`download.js`、`versions.js`、`version.js`、`sw.js`、`manifest.webmanifest`、`offline.html`、`LICENSE`。
- 持久化鍵：`equal-tape.language`（手動語言偏好）、`equal-tape.state.v1`（`schemaVersion: 1`，含單位、精度、尺寸、模式、尺頭方向、縮放與已打孔勾選），皆包在 `try/catch` 並支援損毀 JSON 安全還原。
- 更新機制：一般瀏覽器分頁連網自動查版；主畫面獨立安裝版只在 `?` 按「檢查更新並安裝」時手動更新（且有已打孔勾選時不自動重載）；`offline.html` 固定版本永不自動更新。
- 歷史版本：首版 `v001 · Beta`，`history/index.json` 為 `[]`。

## 正式站瀏覽統計

- 採用共用 `taione` GoatCounter 端點 `https://taione.goatcounter.com/count`，限定 `https://peterkuo.github.io/equal-tape/` 與其 `index.html` 頂層可見時送出一次；僅含固定路徑 `/equal-tape/`、固定標題 `equal-tape` 與隨機防快取值，排除網址參數、片段、尺寸輸入與勾選操作；本機、離線與下載檔不啟用。

## 驗證與測試結果（2026-12-25）

- `node --test tools/verify.mjs`：**20 / 20 PASS**（含 18 語系、離線單檔與白名單、SW 隔離、GoatCounter 隔離、孤兒控件檢查、幾何零誤差 8 項不變量）。
- `node ../webapp-kit/tools/stability-lint.mjs equal-tape`：**PASS — 0 error(s), 0 warn(s)**。
- `node ../webapp-kit/tools/stability-smoke.mjs equal-tape`：**PASS — 5 / 5 gates**。
- 無頭瀏覽器深度互動 E2E（桌面 `1280×800`、手機 `390×844`、`de`、`ar` RTL、雙孔＋半邊距切換、`localStorage` 重整還原、`#` 分享參數還原、`file://` 實開 `offline.html`、截圖人工審視）：**全部通過，0 console.error、0 pageerror、0 失敗網路請求，無水平溢位**。
- 視覺細節修正：已修補分段按鈕文字截斷（`全覽`、`mm` 完整顯示）、SVG 捲尺兩端刻度 `0` / `240` 防重複與內縮對齊、桌面單孔 3 格 KPI 滿寬對稱與手機 2 欄平衡。
- 待實機驗證：iOS Safari / Android Chrome 主畫面安裝、觸控縮放捲尺手感、實際列印匯出 SVG。

## 本機預覽、測試、建置及發布指令

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

- 發布與同步：`node ../webapp-kit/tools/publish-app.mjs equal-tape --sync --queue`（避免搶 `webApps` 鎖）。

## GitHub 儲存庫與發布狀態

- 儲存庫：`https://github.com/peterkuo/equal-tape`（公開，`main` 分支根目錄 Pages）
- 正式網址：`https://peterkuo.github.io/equal-tape/`
- Local 清單與 `webApps` 公開目錄投遞箱狀態：於發布完成後記錄（請見下方更新或最終回報）。

## 已知限制與下一步

- Beta 轉正式版前，依 `webapp-kit/docs/PERSONA-QA.md` 執行 5 角色黑盒假人驗貨（Persona QA）並補測實機 Safari / Chrome。
- 若有進階需求，未來可評估加入英吋分數（如 `1/16"`）讀數顯示或簡易牆面多列（上下雙排掛畫）模式。
