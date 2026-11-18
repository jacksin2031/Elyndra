# Elyndra 整合驗證紀錄 — 2026-10-16

狀態：COMPLETE（本機檔案整合及必要驗證）。主目錄 `F:\Elyndra`，程式版本 v0.61.9。

## 已完成的程式整合

- 採用既有 commit `b0e747b9577ce0cd55a57862c10e4036fc4ab391`，保留 v0.61.9 功能分支的六個 commit；原 GitHub main `2a0e7e1` 是其祖先。
- 479 個 upload 程式檔與該 Git revision 逐檔一致（正規化 CRLF/LF）。復原版沒有需要額外套回的獨有 runtime 修改。
- 本次只增加本機資料保存規則及文件；沒有改動遊戲程式或測試。`F:\Elyndra` 的本機 `main` 將包含此整合提交；以 `git log -1` 查看提交編號。

## 已執行驗證

| 檢查 | 結果 | 證據 |
| --- | --- | --- |
| `npm test`，Node v24.18.0 | PASS：1,201 pass、0 fail、0 skipped；203 test files | `output/integration/npm-test.log` |
| JS 語法 | PASS：200 files（包含於 npm test） | 同上 |
| 靜態 i18n | PASS：627 dictionary keys | `output/integration/i18n.log` |
| Cache contract 對照 `origin/main` | PASS：v0.61.9、token 61009 | `output/integration/cache-check.log` |
| Pages build／私人資料排除 | PASS：218 runtime files，私人保存區與測試／文件／output 未進入產物 | `output/integration/artifact-http-verification.json` |
| 本機產物 HTTP | PASS：index/app/version/worker/SVG 五項回應 200 且 bytes 相同 | 同上 |
| 內置瀏覽器首頁 boot | PASS：日本語首頁、可見 v0.61.9、error log 為空 | `output/integration/browser-boot.json` |
| 獨立 Reviewer（Luna Max） | PASS（限定整合範圍）：程式樹、Git ancestry、artifact exclusion 通過；文件問題已修正並有限複核 | 本紀錄下方 |
| 私人資料保存 | PASS：20,084 檔、2,755,787,300 bytes；原件及副本逐檔 SHA-256 二次核對全部相同 | `output/integration/archive-verification.json` |

## Review 處理

- 本機使用文件的驗證紀錄連結：已建立本檔並填入最終驗證結果。
- 完整 archive 宣稱：最終 manifest 的路徑集合、檔案大小，以及原件／副本 SHA-256 全部通過；三個來源原目錄仍保留。
- README 重新 clone 會取得較舊 main：已改為現有 `F:\Elyndra` 的啟動方式，另列明 v0.61.9 功能分支及 checkout 固定 commit 的指令。
- PowerShell cache 指令：已補上 `$env:CACHE_BASE_REF='origin/main'` 及清除該環境變數步驟。
- Pages 輸出非空會拒絕重建：已提供另一個新輸出目錄的打包方式。

## 私人資料保存結果

| 來源 | 本機保存位置 | 檔案數 | bytes |
| --- | --- | ---: | ---: |
| 復原整合包 | `.local-data/recovered-20261001/` | 14,388 | 906,382,813 |
| 舊 upload 工作目錄 | `.local-data/upload-v0619/` | 5,687 | 1,843,570,543 |
| 下載存檔與 Debug | `.local-data/downloaded-saves/` | 9 | 5,833,944 |
| 合計 | `.local-data/` | **20,084** | **2,755,787,300** |

逐檔清單保存在本機 `output/integration/archive-manifest.json`（包含來源路徑、大小及 SHA-256）；複核記錄為 `archive-verification.json`。原件沒有刪除，舊版本不會覆蓋可執行程式樹。
程式逐檔比較結果為 `output/integration/source-comparison.json`。復原包唯一實質 workflow 差異是 badge 預期版本 v0.61.3 -> v0.61.7；v0.61.9 功能分支已保留對應的新版本檢查。

## 尚未驗證／未執行

- 歷史 `.elyndra` 世界實際載入、IndexedDB／API 設定跨 origin 搬遷。
- 真人遊玩、真實 AI Provider 呼叫、WebGPU 硬件相容、Node 20 runtime。
- GitHub main 更新、CI、正式網站部署。
- 事故前所有未提交檔案的完整復原。保存的歷史復原候選仍保留原本 PARTIAL 標記。
