# equal-tape 專案交接

## 目標與使用情境

- 產品名稱：**捲尺等距打孔尺（Equal Tape）**
- 核心用途：掛畫、裝層板、打孔專用的實體捲尺等距計算器。輸入牆面總寬、物件數量（1–24）、單件寬度（0 為純釘子／掛鉤）、留白規則（`equal` 邊距＝間距 / `half` 邊距＝半間距 / `custom` 自訂左右留白）與掛孔模式（單孔置中／雙孔掛畫與雙孔距），在高對比純向量 SVG 實體捲尺刻度圖上直接顯示每一顆釘孔的精確累積刻度與相鄰間距。
- 裝置優先順序：全裝置可用（行動裝置單手優先，桌機寬螢幕雙欄一屏顯示）。無須特殊硬體權限，100% 離線可用。
- 版本狀態：`v002 · Beta`（`version.js` 為 `const RELEASE = 'v002';`，頁首顯示 `v002 · Beta by TaiOne`）。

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

## 驗證與測試結果（2026-12-26 · v002）

- **v002 修繕摘要（依 `docs/REVIEW.md` Top 3 與關鍵 Bug）**：
  1. **狀態與輸入漏洞修補**：修正 `wireStepper` 的 `oninput`／`onchange` 預存編輯前快照，打字改尺寸後點 Undo 可完整還原舊尺寸與勾選；`applyHashParams()` 套用分享連結後即刻寫入 `localStorage` 並清除 `location.hash`，現場修改重整不再被洗白；單件（`count === 1`）自訂留白時將 `#rightMargin` 鎖為唯讀並自動顯示實際右留白；爆牆時停用 `#exportSvgBtn`；依單位動態同步 `<input max>`；取消 SVG 錯層 `row < 5` 寫死上限（改動態擴展至 48 孔不重疊）。
  2. **輸入框擠壓與 RTL 修正**：桌機 `.field-grid` 改為牆寬獨佔上排、件數與物寬並排下排，`.stepper input` 改用邏輯內距 `padding-inline: 8px 34px`，解決 `mm` 四位數與 `ar` RTL 單位撞字。
  3. **手機動線、44px 熱區與雙向對齊**：將 `.tick-btn` 放大至 `44×44px`、`.segmented-sm .seg-btn` 與 `.text-btn` 升至 `44px`；移除 `#shareBtn` 獨佔深色 `.btn-primary`；將 `.action-bar` 移至 `list-panel` 下方（複製清單與分享配置並排、匯出 SVG 收為低調次要連結），不再攔腰卡在參數與清單之間；新增清單↔捲尺雙向自動捲動對齊（`zoom > 1` 時點選清單平滑置中對應孔位）；`#toast` 升級 `popover="manual"`（R098 Top Layer）。
- `node --test tools/verify.mjs`：**21 / 21 PASS**（含 18 語系、離線單檔與白名單、SW 隔離、GoatCounter 隔離、孤兒控件檢查、幾何零誤差 9 項不變量與 v002 回歸檢查）。
- `node ../webapp-kit/tools/stability-lint.mjs equal-tape`：**PASS — 0 error(s), 0 warn(s)**。
- `node ../webapp-kit/tools/stability-smoke.mjs equal-tape`：**PASS — 5 / 5 gates**。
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

- 2026-12-27 (v003): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
