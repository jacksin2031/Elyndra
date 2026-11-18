# Elyndra 本機使用與整合說明

本機正式工作目錄：`F:\Elyndra`，版本 **v0.61.9**。日後編輯、測試及啟動均使用這個目錄。

## 啟動

在 PowerShell 執行：

```powershell
Set-Location F:\Elyndra
python -m http.server 4173 --bind 127.0.0.1
```

瀏覽器開啟 `http://127.0.0.1:4173/`。用 `Ctrl+C` 停止伺服器。
這個靜態伺服器只提供前端，並不執行 `api/` 的伺服器端功能。
瀏覽器設定、IndexedDB 與 API key 按 browser/origin 分開保存；原有遊戲分頁的資料不會因檔案整合自動搬到這個網址。請用遊戲內匯入功能載入已保存的 `.elyndra`，不要覆寫瀏覽器 profile。

## 目錄與資料來源

| 位置 | 用途 |
| --- | --- |
| 根目錄、`src/`、`api/`、`assets/` | 單一可執行程式樹，沿用既有 v0.61.9 Git 歷史 |
| `test/`、`scripts/` | 現有測試、檢查及 Pages 打包 |
| `docs/` | 專案文件、整合計畫與驗證結果 |
| `.local-data/recovered-20261001/` | 原復原包的完整本機保存，包括較舊程式、原檔、圖片、Git 候選、存檔及瀏覽器證據 |
| `.local-data/upload-v0619/` | 舊 upload worktree 的完整檔案保存，包括 output、瀏覽器 profile、舊 `.git` 指標及產物 |
| `.local-data/downloaded-saves/` | 原 `F:\資料夾\下載\Elyndra-save` 的 Debug／世界檔 |
| `output/integration/` | 逐檔 SHA-256 清單、複製及驗證 log |

`.local-data/` 只供本機保存，已加入 `.gitignore`，不應上傳或公開。Pages 使用既有 allowlist 打包，只納入 runtime 檔案。
原本三個來源目錄全部保留作回復用途；它們不再是日常開發入口。舊 worktree 的失效 `.git` 指標只保存在 archive，主目錄使用全新 clone 的正常 `.git`。

## Git 整合決定

- 原 GitHub `main`：`2a0e7e137754839ee5f56b97ed9685c72caab777`，v0.61.7。
- 最新既有功能分支：`feature/webgpu-browser-decision-engine`，`b0e747b9577ce0cd55a57862c10e4036fc4ab391`，v0.61.9；包含原 main 的全部歷史。
- 本機 upload 的 479 個程式檔與該功能分支逐檔一致（忽略 CRLF/LF 差異），無需重造 commit 或覆蓋新功能。
- 復原版 469 個程式檔與原 main 比較，正規化換行後，唯一差異是 workflow 把預期 badge 從 v0.61.3 修正為 v0.61.7；新分支已進一步使用 v0.61.9，故保留新分支的部署檢查。
- 遠端其他歷史分支由 clone 保留為 remote refs，沒有把已淘汰、互相替代的歷史修補重新套用至 runtime。
- 本次只整合本機。GitHub main 及正式網站不會因本機整合而更新。

## 驗證與限制

PowerShell 檢查指令：

```powershell
npm test
python scripts/scan-i18n-coverage.py
$env:CACHE_BASE_REF='origin/main'
npm run cache:check
Remove-Item Env:CACHE_BASE_REF
node scripts/build-pages-artifact.mjs
```

Pages 打包要求輸出目錄不存在或為空；已有 `.pages-artifact` 時可指定另一個全新輸出位置，毋須刪除舊產物：

```powershell
node --input-type=module -e "import {buildPagesArtifact} from './scripts/build-pages-artifact.mjs'; console.log(buildPagesArtifact({destination:'output/pages-review'}))"
```
實際結果見 [整合驗證紀錄](CONSOLIDATION_20261016.md)。
檔案 SHA-256 相同只證明保存完整，並不證明歷史世界檔可正常載入。事故前 v0.61.2 完整復原、真人遊玩、真實 AI Provider、WebGPU 裝置相容及線上部署均屬不同驗證範圍。本次沒有觸發付費 AI 或自動載入舊 browser profile。
