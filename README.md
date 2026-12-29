# 班級經營：自律小宣言

教室的自律卡片掛袋，做成 App。A digital pocket chart for class self-discipline cards. Open `index.html`; no login, nothing is sent anywhere.

- **卡片**：點口袋放卡片，再點一次收回。每人每天每個項目一張。點車廂可以一次給全班，點名牌看自己的累積。
- **統計**：日、週、月、學期、學年，可下載成表格。沒有排名。學年從 8 月 1 日開始，下學期從 2 月 1 日開始。
- **宣言**：逐句亮起並朗讀。
- **設定**：班級、同學、座號、宣言項目、顏色、圖案都可以增減。每班各自獨立。

第一次使用：在「設定」新增同學、貼上名單，或匯入班級檔案。同學和卡片只存在那台裝置的瀏覽器（`localStorage`），不會同步，請定期下載備份。

**Never commit student names.** The page starts empty; class lists are typed in or imported on each device.

Font: subsets of [Huninn 粉圓](https://github.com/justfont/Huninn) (`FONT-LICENSE.txt`). `huninn-subset.woff2` has the app's own text; `huninn-common.woff2` has common characters and loads only when needed. After changing text in the app:
`pyftsubset Huninn-Regular.ttf --text-file=index.html --unicodes=U+0020-007E --flavor=woff2 --output-file=huninn-subset.woff2`
