# SF6 幀數表

瀏覽 Street Fighter 6 全部角色的招式幀數（frame data）。數據擷取自 [streetfighter.com](https://www.streetfighter.com/6/character)，整理成 JSON，以 Next.js 和 shadcn/ui 顯示。

## 開始使用

需要 Node.js 22.13 或以上版本。

```
npm install
npm run dev
```

開啟 http://localhost:3000 。數據檔案 `data/frames.json` 已經建立。

## 語言

頁首可以切換中文和英文，選擇保存在瀏覽器（localStorage 的 `lang`），沒有選擇時為中文；頁面預先以中文產生，選了英文時載入後才切換。中文介面只顯示中文招式名和備註，英文介面使用官網原文；兩種介面都可以用中文或英文搜尋。

介面文字全部在 `src/lib/i18n.ts`。新增語言時，在 `LOCALES` 加上代號，再加一份結構相同的文字，缺少的項目會在編譯時報錯；`src/lib/labels.ts` 負責翻譯官網數據內的字詞。

## 連招生成器

連招生成器預設隱藏，在角色頁按「連招生成器 (未完成)」才會顯示，選擇會保存在使用者的瀏覽器；網址帶有連段時會直接顯示。

按招式的「起手」，表格便只列出可以接上的招式，並顯示接法、寬裕幀數和增加的傷害；也可以自動找出每種氣槽花費下的最高傷害。計算全部在瀏覽器內進行，程式在 `src/lib/combo.ts`。

「起手時機」選「確反 -6」時，只會用 6 幀或以內的起手，並按 Punish Counter 計算（沒有計算距離）。「不放幀」只用可以預輸入的接法，排除需要放幀的目押。連段會寫入網址，可以分享或重新整理；收藏和條件只保存在使用者自己的瀏覽器。

- **目押**：下一招發生 ≤ 命中幀。**取消**：下一招發生 ≤ 命中後對手不能行動的幀數（由持續、硬直和命中幀推算），並須符合官網的取消欄位和備註。
- 目押會標明餘下的幀數，文字記譜寫成 `M(2F)`；由 Drive Rush 使出的招式會標示「DR +4」，例如隆的現代模式 `H`（+4）接不上 `M`，但 `DRC H`（+8）可以。
- 餘 0 幀的目押會寫成「>」，不寫「目押」：這種接法可以預輸入，不用放幀，所以較易。開啟「不放幀」後，連段和後續招式的目押只用「>」。
- 目押或連打的按鍵如果與上一招的派生技（例如目標連段的下一段）相同，出來的會是派生技，因此不會列出。例如隆的現代模式 `M, M` 是不破三連擊。`AUTO+M` 與 `M` 對目標連段來說是同一個鍵，所以 `M, AUTO+M` 也不會列出。相反，以 `AUTO+M` 起手後再按任何鍵都不會變成目標連段，除非官網指令表寫明（SAGAT 的 `AUTO+M > H`／`2H`、M. BISON 的 `AUTO+H > 6H`／`2H`、ARJUN 的 `AUTO+H > H`）。按住 AUTO 重複按同一個鍵會變成輔助連段，因此不會列為目押。
- 如果目標連段的下一段沒有方向，而後續招式是前或後加同一個鍵（例如 JP 的 `4MP, 4MP`），沒有資料可以確認出來的是哪一招，因此只列為「未確認」。
- **Drive Rush 取消**：消耗 3 格，第 10 幀起可以出招，該招命中幀 +4，其後傷害乘以 85%。只限官網取消欄位容許取消必殺技的招式，目標連段也一樣，例如隆的 `MP > LK` 不能 DR 取消。
- **連打取消版**（例如 Zangief 的 3F 普通技）不能單獨使出，只會在連打取消時出現。
- 補正、Counter（+2 幀）、Punish Counter（+4 幀、首招傷害 1.2 倍）和 Drive Rush 的規則參考 [SuperCombo Wiki](https://wiki.supercombo.gg/w/Street_Fighter_6/Game_Data)。
- **距離**：每次命中都會推開對手，累計後超出下一招的攻擊距離就不會列為目押；剛好在邊緣的標示為「距離可能不夠」；Drive Rush 會重新貼身。攻擊距離和輕攻擊的推開距離來自 SuperCombo Wiki（`data/raw/attack-range.supercombo.json`），中、重攻擊沒有數據，以遊戲內實測和實戰連段反推估算（見 `src/lib/combo.ts` 的 `PUSH`）。只檢查目押，不檢查取消和連打；TIFA 尚無距離數據。
- **限制**：起手假設貼身命中。官網沒有浮空數據，倒地後只計算取消和派生，以及 `src/lib/juggle.ts` 收錄的追擊（隆的 OD 上段足刀踢回彈、電刃 OD 波掌擊崩倒，數據和連段來自 SuperCombo Wiki）；其他追擊須開啟「未確認的接法」自行加入。跳躍攻擊沒有官方命中幀，以 +8（輕攻擊 +4）估算。只要 Drive 還有剩，不論多少都可以使出 OD 技或 DR 取消，用完便進入 Burnout；連段途中回復的 Drive 不計算在內。

## 連段影片

角色名旁邊的「連段影片」列出該角色的 YouTube 連段教學，資料在 `data/combo-videos.json`，每條影片一行，按發佈日期由新到舊排列，可以直接修改：

| 欄位 | 內容 |
| --- | --- |
| `id` | YouTube 影片編號（網址 `v=` 後的 11 個字元） |
| `lang` | `zh`、`en` 或 `ja` |
| `mode` | `classic`、`modern` 或 `both`（影片示範的操作模式） |
| `title`、`channel`、`length`、`date` | 標題、頻道、長度和發佈日期 |

影片在 2026-12-30 搜集，並逐條確認可以播放；內容由各頻道製作，與本網站的數據無關。TIFA 尚未推出，因此沒有影片。

## 現代模式

角色頁和搜尋頁都可以切換經典／現代模式。現代模式會改變指令的顯示和搜尋，連招生成器也只使用現代模式有的招式。模式切換的第三項「現代沒有的招式」只列出現代模式缺少的招式，並顯示經典指令。

- 以 SP 鍵使出的必殺技和超必殺，傷害為 80%；搓招為 100%。超必殺的最低保證傷害不受影響。依據是官網 MODERN 分頁的說明。
- 連招生成器選「用 SP 鍵，不搓招」時，不會使用必須搓招的招式。
- 部分輕攻擊在現代模式只可以在連打中使出，因此不能用作起手；其中寫成 `AUTO+L > L` 的，只能接在 `AUTO+L` 之後。
- 少數招式以 SP 鍵使出時不是 80%（例如肯的迅雷腿派生技傷害不變），以官網 MODERN 分頁寫明的數值為準。

現代模式的指令和傷害來自官網幀數表的 MODERN 分頁（`data/raw/frame-data-modern.json`，2026-12-29 擷取），由 `scripts/modern.mjs` 配對到經典模式的招式。沒有列在該分頁的招式就是「現代模式沒有的招式」，以下情況例外：

- 蹲姿重攻擊改為 `3+H`，官網以另一個招式名稱列出。
- 弱／強版以 SP 鍵後的方向選擇（達爾西姆的瑜伽弧和 SA1、拉希德的旋風彈、JP 的三頭神特里格拉夫）：官網只在中版寫「SP > 4 / 5 / 6」，網站拆開為弱 `> 4`、強 `> 6`。
- 迪·傑的空中聚會 `M > M`、阿爾俊的 `AUTO+H > H`、JP 的風神斯特利伯格 `1／2／3+SP`：幀數表漏列或與官網指令表（COMMAND LIST）不符，採用指令表。
- `AUTO+M > M` 這類沒有列在指令表的目標連段，是輔助連段的第二下，網站寫成一直按住 AUTO。

## 更新數據

官網會拒絕非瀏覽器的用戶端（curl 會收到 403），因此須在瀏覽器內擷取：

1. 開啟 https://www.streetfighter.com/6/character/ryu/frame
2. 將 `scripts/extract-in-browser.js` 的全部內容貼入 DevTools console，等待約兩分鐘（頁面會自動切換角色）
3. 將下載的 `frame-data.json` 和 `frame-data-modern.json` 放入 `data/raw/`
4. 執行 `npm run data:build`。使用 `npm run dev` 時會自動更新；正式環境須重新建置（`npm run build`）

如有新角色、新招式或新的備註句式，請在 `data/character-names.zh-hant.json`、`data/move-names.zh-hant.json` 和 `data/notes.zh-hant.json` 加上中文；缺少時網站會顯示英文原文，`data:build` 也會逐項列出。指令前的條件（例如「(During Sprint)」）則在 `data/command-text.zh-hant.json`，缺少時同樣顯示英文，但 `data:build` 不會列出。

## 部署

網站是純靜態檔案，沒有伺服器：`npm run build` 會把全部頁面輸出到 `out/`。推送到 `main` 後，GitHub Actions（`.github/workflows/pages.yml`）會自動建置並發佈到 GitHub Pages，網址是 https://streetfighter6.abby.md 。

## Android App

`android/` 是一個很小的 Android 專案，把整個網站（`out/`）放進 APK，以 WebView 顯示，因此沒有網絡也能使用。App 沒有要求網絡權限；連段影片和官網連結會交給瀏覽器或 YouTube 開啟。支援 Android 8.0 或以上版本，並需要較新的 Android System WebView（一般會自動更新）。

推送到 `main` 後，GitHub Actions（`.github/workflows/android.yml`）會自動打包，並更換 Release [`android`](https://github.com/abbychau/streetfighter-framedata/releases/tag/android) 內的 APK；首頁的下載連結指向這個檔案，網址固定不變。手動執行時可以選擇先在模擬器測試（`android/smoke_test.py`），測試失敗便不會發佈，截圖在該次執行的 Artifacts。

App 的內容在打包時固定，網站更新後須安裝新的 APK。版本號使用 Actions 的執行編號，因此可以直接覆蓋舊版。

簽署金鑰存放在 repo 的 secrets：`ANDROID_KEYSTORE_BASE64`（PKCS#12 檔案，別名 `sf6`）和 `ANDROID_KEYSTORE_PASSWORD`。更新 App 必須使用同一條金鑰，請另外保存備份。

## 數據 API

以下檔案在建置時產生，內容固定，不接受參數；搜尋頁會下載全部招式，然後在瀏覽器內篩選。

| 路徑 | 內容 |
| --- | --- |
| `/api/characters.json` | 角色列表 |
| `/api/characters/:slug.json` | 單一角色及其全部招式 |
| `/api/moves.json` | 全部角色的招式 |

搜尋頁的條件會寫入網址，可以分享（`src/lib/search-params.ts`）。

「被擋」篩選的界線：`safe` 為 -3 或以上，`unsafe` 為 -4 或以下。

## 數據檔案

網站只讀取 `data/frames.json`，由 `npm run data:build` 根據 `data/raw/` 和 `data/` 內的中文對照產生，請不要直接修改。內容是角色列表，每個角色帶有自己的招式，每招一行；欄位見 `src/lib/types.ts`。官網原文以文字保存（因為有 `21+12 frame(s) after landing`、`-3～2` 這類值），`startupNum`、`blockMin` 等數值欄位用於排序和篩選。範圍值取最小的數字。

檔案會在建置時打包進網站，部署時不用另外帶上數據。角色頁和搜尋頁使用同一套篩選條件（`src/lib/filter.ts`）。

## 中文名稱與備註

官網繁中版的招式名和備註都是英文，因此中文另外維護，由 `scripts/zh.mjs` 在產生數據檔案時加入 `nameZh` 和 `notesZh`。連招生成器只讀取英文原文，修改譯文不會影響計算。

- **首發 18 名角色的招式名**：以遊戲內簡體中文出招表的譯名轉為繁體，來源是[遊民星空的出招表截圖](https://www.gamersky.com/handbook/202306/1603524.shtml)。出招表沒有列出的少數名稱（例如各角色鬥氣迸放和鬥氣反攻的別名）是本專案的翻譯。
- **DLC 角色的招式名**：找不到官方中文名的完整資料，由本專案參考官網日文版的原名翻譯，並非官方譯名。
- **備註**：由本專案按句式翻譯，切換到英文介面可以查看原文，如有出入以原文為準。

中文角色名的來源：DLC 角色取自官網繁中版的角色頁；初始角色在官網只有英文名，取自巴哈姆特 GNN 的角色介紹報道。JP 沒有中文名。

## 角色頭像

`public/characters/*.webp`（224×224）取自官網 Buckler's Boot Camp 的角色圖片；TIFA 在該處沒有圖片，由官網角色頁的圖片裁剪而成。新增角色時，以角色代號（例如 `ryu.webp`）放入同一資料夾。

數據、角色名稱及角色圖片的版權屬 CAPCOM 所有；TIFA 的版權屬 CAPCOM 及 SQUARE ENIX 所有。
