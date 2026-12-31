# 班級經營：自律小宣言

教室的自律卡片掛袋，做成 App。A digital pocket chart for class self-discipline cards. Open `index.html`; no login. Nothing is sent anywhere unless a class turns on cloud sync.

- **卡片**：點口袋放卡片，再點一次收回。每人每天每個項目一張。點車廂可以一次給全班，點名牌看自己的累積。
- **統計**：日、週、月、學期、學年，可下載成表格。沒有排名。學年從 8 月 1 日開始，下學期從 2 月 1 日開始。
- **宣言**：逐句亮起並朗讀。
- **設定**：班級、同學、座號、宣言項目、顏色、圖案都可以增減。每班各自獨立，一台裝置一次只開一個班，換班級要輸入代碼。

第一次使用：在「設定」新增同學、貼上名單，或匯入班級檔案。同學和卡片存在那台裝置的瀏覽器（`localStorage`），打開雲端同步的班級也會加密存到雲端。請定期下載備份。

## 雲端同步 Cloud sync

`backend/Code.gs` 放在 Google 試算表的 Apps Script，部署後把網址填到 `index.html` 的 `API`。留空就沒有雲端功能。

1. 新增一個 Google 試算表，開「擴充功能 → Apps Script」，貼上 `Code.gs`，存檔。
2. 「部署 → 新增部署作業 → 網頁應用程式」。執行身分：我。誰可以存取：所有人。
3. 複製 `/exec` 結尾的網址。

Each class has a 12-character code. The code makes the record's address and its AES-GCM key on the device, so class records are stored encrypted. The codes themselves are kept in the last column of the sheet, so a lost code can be looked up and the school administrator can open every class. **Anyone who can open the sheet can open the classes, so keep it private.** The administrator password is set as `MASTER` in Apps Script only; never commit it. Wrong guesses are limited per day. Two devices' changes are merged. After editing `Code.gs`, deploy a new version of the same deployment so the address stays the same.

**Never commit student names.** The page starts empty; class lists are typed in or imported on each device.

Font: subsets of [Huninn 粉圓](https://github.com/justfont/Huninn) (`FONT-LICENSE.txt`). `huninn-subset.woff2` has the app's own text; `huninn-common.woff2` has common characters and loads only when needed. After changing text in the app:
`pyftsubset Huninn-Regular.ttf --text-file=index.html --unicodes=U+0020-007E --flavor=woff2 --output-file=huninn-subset.woff2`
