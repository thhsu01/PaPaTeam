# 爬爬小隊 🏔️

探索台灣山林的登山隊伍網頁平台。紀錄每一次的山中冒險，分享路線攻略與群體回憶。

**線上網站**: [爬爬小隊官網](https://thhsu01.github.io/PaPaTeam/)

## 特色

- 📍 **計畫行程** — 即將出發的登山路線
- 📋 **候選清單** — 待探索的山峰與古道
- 🏅 **歷史紀錄** — 已完成登山的紀念冊

## 快速開始

### 檢視網站

1. Clone 本倉庫
```bash
git clone https://github.com/thhsu01/PaPaTeam.git
cd PaPaTeam
```

2. 用瀏覽器開啟 `index.html`
```bash
# macOS / Linux
open index.html

# Windows
start index.html
```

或用本機伺服器（推薦）
```bash
# Python 3
python -m http.server 8000

# Node.js (npx)
npx http-server
```

然後訪問 `http://localhost:8000`

### 編輯內容

首頁的行程清單放在 `index.html` 的 `data` 物件；各詳情頁的航點資料則在該頁底部的
`schedule` 陣列。兩者都在頁面自己的 `<script>` 標籤內，沒有資料庫。

**編輯計畫行程：** `index.html` → `data.planned` 陣列

**編輯候選清單：** `index.html` → `data.candidate` 陣列

**編輯歷史紀錄：** `index.html` → `data.completed` 陣列

**編輯山峰詳情：** 修改對應 HTML 檔案（如 `nanshijiao.html`）底部的 `schedule` 陣列。
詳情頁用的是 `schedule`，不是首頁的 `data` 物件；地圖、圖表、時間軸都由它推導。

**加入實走軌跡：** 已完成的行程若有 GPS 紀錄，把簡化後的座標陣列存成
`assets/tracks/<頁名>-<YYYY-MM-DD>.js`，`init` 的 `map.track` 給樣式就好——
`detail.js` 依 `trip.date` 載入那個檔，地圖就改畫實際軌跡而非航點直線。

## 檔案結構

<!-- manifest-tree:start -->
```
PaPaTeam/
├── index.html                   # 主首頁：計畫／候選／歷史三區
├── footprint.html               # 足跡地圖：山頭插旗＋實走軌跡
│
│   已完成（十九頁附實走 GPS 軌跡）
├── qixingshan.html              # 七星山主東峰 冷水坑O型（2026-11-08）
├── datongshan.html              # 樹林大棟山縱走：大同山 × 青龍嶺 × 大棟山（2026-10-11）
├── shanying.html                # 山佳鶯歌縱走：石灰坑山 × 望湖山 × 鶯歌石（2026-09-27）
├── nanshijiao.html              # 微笑山線 × 南勢角山 × 一線天（2026-08-02）
├── dinghu.html                  # 猴崁水圳 × 青楓步道 × 頂湖O型（2026-06-20）
├── laojiujianshan.html          # 內溝山系 O 型全系列縱走（2026-05-01）
├── mochashan.html               # 聖母步道：抹茶山春季挑戰（2026-03-14）
├── meihuashan.html              # 梅花山全系列挑戰縱走（2026-01-10）
├── huoyianshan.html             # 火炎山、北鞍古道 O 走（2025-12-13）
├── daluntouweishan.html         # 大崙頭尾山親山步道（環狀）（2025-09-29）
├── eweishan.html                # 鵝尾山 × 簡厝支線（2025-08-30）
├── daqitou.html                 # 大崎頭 × 鵝尾山 × 坪頂古圳（環狀）（2025-06-15）
├── zhongzhengshan.html          # 中正山親山步道（原路折返）（2025-04-27）
├── henglingguidao.html          # 橫嶺古道 × 紗帽山 環狀（2025-03-23）
├── caolingguidao.html           # 草嶺古道芒花季（單向越嶺）（2024-11-23）
├── jinmianshan.html             # 金面山親山步道 × 剪刀石（2024-10-06）
├── jiantanshan.html             # 劍潭山親山步道 × 老地方觀機平台（2024-08-04）
├── nangangshan.html             # 南港山 + 九五峰 + 象山縱走（2024-06-30）
├── hushan.html                  # 虎山親山步道（2024-04-20）
│   計畫（一頁）
├── junjianyan.html              # 軍艦岩 × 丹鳳山：唭哩岸 → 新北投（2027-01-10 出發）
│   候選（七頁）
├── leitingfeng.html             # 雷霆峰 × 基隆山：隔頂 O 型（黃金一稜上攀）
├── yuanshan.html                # 微笑山線 鳶山彩壁 O 型：三峽 → 鳶尾山
├── datunshan.html               # 大屯三峰縱走：鞍部 → 二子坪
├── bishan.html                  # 碧山 + 白石湖山：原始縱走
├── shiqiulinling.html           # 獅球嶺砲台：基隆歷史古蹟
├── xinshan.html                 # 五指山古道 × 新山 × 夢湖 O 型
├── youluoshan.html              # 油羅山 O 型：第一登山口上 → 第二登山口下
│
├── assets/
│   ├── footprint-data.js        # 足跡地圖資料（build_footprint.py 產生，勿手改）
│   ├── footprint-borders.js     # 足跡地圖的縣市界（靜態）
│   ├── site.css                 # 全站共用樣式：skip link、鍵盤焦點、reduced-motion
│   ├── site.js                  # 全站共用腳本：天氣代碼對照表（PaPaWeather）
│   ├── detail.css               # 詳情頁共用樣式：圖表、地圖、航點卡、時間軸
│   ├── detail.js                # 詳情頁共用腳本：Leaflet、Chart.js、天氣、時間軸、共用區塊
│   ├── img/
│   │   ├── hero-wide.webp       # 首頁主圖（寬版）
│   │   ├── hero-tall.webp       # 首頁主圖（直版）
│   │   ├── junjianyan.webp      # 卡片圖：軍艦岩
│   │   ├── jinmianshan.webp     # 卡片圖：剪刀石
│   │   ├── shanying.webp        # 卡片圖：鶯歌石
│   │   ├── bishan.webp          # 卡片圖：龍船岩
│   │   ├── qixingshan.webp      # 卡片圖：七星山
│   │   ├── mochashan.webp       # 卡片圖：抹茶山
│   │   ├── xinshan.webp         # 卡片圖：新山與夢湖
│   │   ├── leitingfeng.webp     # 卡片圖：黃金一稜
│   │   ├── yuanshan.webp        # 卡片圖：鳶山彩壁
│   │   ├── youluoshan.webp      # 卡片圖：油羅山杉木林（暫用）
│   │   ├── datunshan.webp       # 卡片圖：大屯三峰
│   │   ├── shiqiulinling.webp   # 卡片圖：獅球嶺砲台
│   │   ├── datongshan.webp      # 卡片圖：大棟山
│   │   ├── nanshijiao.webp      # 卡片圖：圓通寺一線天
│   │   ├── dinghu.webp          # 卡片圖：草山觀瀑吊橋
│   │   ├── laojiujianshan.webp  # 卡片圖：鷹石尖
│   │   ├── meihuashan.webp      # 卡片圖：大石展望點
│   │   ├── huoyianshan.webp     # 卡片圖：火炎山
│   │   ├── daluntouweishan.webp # 卡片圖：樹之亭
│   │   ├── eweishan.webp        # 卡片圖：水田鞦韆
│   │   ├── daqitou.webp         # 卡片圖：坪頂古圳
│   │   ├── zhongzhengshan.webp  # 卡片圖：中正山觀景台
│   │   ├── henglingguidao.webp  # 卡片圖：紗帽山
│   │   ├── liyushan.webp        # 卡片圖：鯉魚山小人國模型
│   │   ├── caolingguidao.webp   # 卡片圖：草嶺芒花
│   │   ├── bailusishan.webp     # 卡片圖：大湖公園拱橋
│   │   ├── wenjianshan.webp     # 卡片圖：文間山望摩天輪
│   │   ├── jiantanshan.webp     # 卡片圖：老地方觀機平台
│   │   ├── nangangshan.webp     # 卡片圖：九五峰巨石
│   │   ├── baoshanxi.webp       # 卡片圖：豹山溪
│   │   ├── hushan.webp          # 卡片圖：虎山峰望台北 101
│   │   └── xiangshan.webp       # 卡片圖：象山一線天
│   └── tracks/                  # 已完成行程的實走 GPS 軌跡（簡化後的座標陣列）
│       ├── qixingshan-2026-11-08.js
│       ├── datongshan-2026-10-11.js
│       ├── shanying-2026-09-27.js
│       ├── nanshijiao-2026-08-02.js
│       ├── dinghu-2026-06-20.js
│       ├── laojiujianshan-2026-05-01.js
│       ├── mochashan-2026-03-14.js
│       ├── meihuashan-2026-01-10.js
│       ├── huoyianshan-2025-12-13.js
│       ├── daluntouweishan-2025-09-29.js
│       ├── eweishan-2025-08-30.js
│       ├── daqitou-2025-06-15.js
│       ├── zhongzhengshan-2025-04-27.js
│       ├── henglingguidao-2025-03-23.js
│       ├── caolingguidao-2024-11-23.js
│       ├── jinmianshan-2024-10-06.js
│       ├── jiantanshan-2024-08-04.js
│       ├── nangangshan-2024-06-30.js
│       └── hushan-2024-04-20.js
│
├── tools/
│   ├── build_footprint.py       # 產生足跡地圖資料（走完新行程要跑）
│   ├── papa_common.py           # Python 工具共用：根目錄、切航點物件
│   ├── papa_gpx.py              # GPX 幾何共用：讀檔、距離、DP 簡化、爬升中位數
│   ├── gpx_cluster.py           # 評估新路線：GPX 分群比較、段距中位數與行前時刻
│   ├── trip_from_gpx.py         # 走完後依 GPX 重算：軌跡檔、抵達時刻、里程、休息點、爬升
│   ├── spec_sweep.py            # 全站規格掃描（改完 schedule 或版面就跑一次；全過回傳 0）
│   ├── fact_check.py            # 事實一致性：同一個日期／里程在頁內各處是否相符
│   ├── bump_assets.py           # 共用資產的 ?v= 內容雜湊（改了 assets/ 的共用檔就跑）
│   ├── pw-env.js                # 兩支 Playwright 工具共用的伺服器／瀏覽器／擋網址
│   ├── redteam.py               # 把倉庫改壞，確認每條檢查規則真的會紅
│   ├── manifest_tree.py         # 由 manifest.json 產生 README 的檔案樹（改了 manifest 就跑 --write）
│   ├── contrast/                # 對比度實測（改顏色後跑；需 Playwright）
│   │   ├── check.js             # 量測器，檔頭記了四個量測坑
│   │   ├── stubs.js             # Leaflet／Chart.js 最小樁件
│   │   ├── tw.css               # 本地建置的 Tailwind（建置產物）
│   │   └── build-css.sh         # 重建 tw.css（改完 HTML 要跑）
│   └── regress/                 # detail.js 的執行期基準（改 detail.js 後跑；需 Playwright）
│       ├── check.js             # 量 27 頁的時間軸／標記／海拔圖／航點卡，逐欄比對基準
│       ├── record.js            # 錄下 detail.js 交給 Leaflet 與 Chart.js 的東西
│       └── baseline.json        # 基準。只有 --update 會寫，git diff 它就是審查面
│
├── manifest.json                # 專案入口索引：各檔案的意義、慣例、待辦（README 的檔案樹由它產生）
├── integrity.json               # 檔案清單與 blob SHA（由 GitHub Action 自動產生，勿手改）
├── .github/workflows/
│   ├── integrity.yml            # push 到 main 後重算 integrity.json
│   ├── spec.yml                 # 每次 push 與 PR 跑 spec_sweep.py 與 fact_check.py
│   └── contrast.yml             # push 到 main 與 PR 動到 HTML／CSS／JS 時跑對比度實測與執行期基準
│
├── .gitignore                   # 編輯器、系統檔、node_modules
│
├── ARCHITECTURE.md              # 架構指南（規範權威）：段落規格、色彩 token、腳本規格
├── CONTEXT.md                   # 領域語彙：行程、航點、pos、最高點 vs 山頂、行程事實、共用區塊（動任何頁面前先讀）
├── READABILITY_AUDIT.md         # 可讀性與對比度審計紀錄（改顏色前必讀）
├── SNIPPETS.md                  # 元件片段快速參考
├── CONTRIBUTING.md              # 貢獻指南：編輯清單與代碼風格
├── README.md                    # 本檔案
├── docs/adr/                    # 架構決策記錄
│   └── 0001-chartjs-behind-the-seam.md # 決策紀錄：Chart.js 藏在接縫後面
│
├── docs/                        # 文件：路線規劃規則、架構決策記錄
│   ├── PLANNING_RULES.md        # 路線規劃規則：評估流程、數字算法、頁面狀態、合併與回報
│   └── adr/                     # 架構決策記錄
│       └── 0001-chartjs-behind-the-seam.md # 決策紀錄：Chart.js 藏在接縫後面
└── skills/                      # Claude 技能（操作順序；規則在 docs/）
    ├── papateam-route-eval/     # 評估新路線 → 候選頁
    │   └── SKILL.md             # Claude 技能：評估新路線 → 候選頁
    └── papateam-trip-complete/  # GPX → 已完成頁
        └── SKILL.md             # Claude 技能：GPX → 已完成頁
```
<!-- manifest-tree:end -->

這棵樹由 `manifest.json` 產生（`python3 tools/manifest_tree.py --write`），每個檔的那一句
是條目的 `short` 欄位，已完成頁的日期從軌跡檔名推導。新增檔案只改 `manifest.json`；
樹過期或漏條目，`spec_sweep` 會紅。

改完任何一頁後，在專案根目錄跑一次規格掃描：

```bash
python3 tools/spec_sweep.py
```

它檢查段落 id 與順序、共用區塊的掃載點有沒有放對（沒有人把導覽列、航點卡手寫回來）、
四個 `<h2>` 的主詞、`init` 的設定鍵是不是 `detail.js` 認得的、灰階是否誤用 slate、
最高點的語意色、總里程有沒有顯示、每個航點是否都有 `advice`，以及里程的單調性與
「每段不得短於兩點直線距離」。全部通過會回傳 0。**push 與 PR 時 CI 也會跑同一支**，
不過就會擋下來。

改到顏色時另外跑對比度實測（需 Playwright；CI 在 push 到 main 與 PR 時也會跑）：

```bash
bash tools/contrast/build-css.sh      # tw.css 是掃 HTML 產生的，改完頁面要重建
python3 -m http.server 8099 &
node tools/contrast/check.js --all
```

忘了重建也不會靜靜量錯——`check.js` 會比對頁面用到的 utility，缺了就中止並提示。

改到 `assets/detail.js` 時跑執行期基準。它只穿過 `PaPaDetail.init(cfg)`，量另一側的結果
——27 頁的時間軸 DOM、地圖標記樣式、海拔圖設定、航點卡欄位——逐欄與
`tools/regress/baseline.json` 比對：

```bash
python3 -m http.server 8099 &
node tools/regress/check.js             # 沒打算改畫面的改動：27 頁必須零變動
node tools/regress/check.js --update    # 打算改畫面：重寫基準，git diff 它，一起提交
```

動到 HTML、CSS 或 JS 時，CI 會把對比度與執行期基準都跑一次——push 到 main 與 PR 都跑
（`.github/workflows/contrast.yml`）。

改到 `assets/` 下任何一支共用檔（`site.css`、`detail.css`、`site.js`、`detail.js`）之後，
跑一次版本號：

```bash
python3 tools/bump_assets.py     # 27 頁的 ?v= 換成新的內容雜湊
```

導覽列等區塊由 `detail.js` 產生，新版 HTML 配上快取裡的舊版 JS 會讓整條導覽列不見
（2026-09-07 正式站發生過）。URL 帶內容雜湊就不會抓到舊檔；忘了跑，`spec_sweep` 會紅。

二十七個詳情頁不各自實作地圖與圖表——那些機制都在 `assets/detail.js`，各頁只寫自己的
`schedule` 陣列與 `PaPaDetail.init({...})` 設定。**動任何頁面前先讀 `ARCHITECTURE.md`**，
它規定了詳情頁只能有五個段落、id 與順序固定，以及色彩一律走 `--accent` token。

## 技術棧

- **HTML5** — 語意化標記
- **Tailwind CSS** — 整體樣式（CDN）
- **JavaScript** — 輕量級互動邏輯
- **Chart.js** — 高度與難度圖表
- **Leaflet** — 登山路線地圖

所有資源均通過 CDN 載入，無需本機構建或編譯步驟。

## 貢獻

歡迎協助改進！詳見 [CONTRIBUTING.md](CONTRIBUTING.md)

## 常見問題

**Q: 如何新增一條新的登山路線？**

A: 
1. 在 `index.html` 中的 `data.candidate` 或 `data.planned` 陣列新增物件
2. 按需建立對應的 HTML 詳情頁（參考現有 HTML 結構）
3. 在 index.html 卡片中設定 `url` 指向新頁面

**Q: 圖片和地圖無法載入？**

A: 檢查網路連接。本站依賴 Unsplash、CDN 等外部資源。如需離線版本，可將圖片和資源本地化。

**Q: 如何自動部署更新？**

A: 本倉庫已設定 GitHub Pages 自動部署。Push 到 main 分支後，網站會自動更新。

## 授權

© 2026 爬爬小隊 PaPaTeam. 版權所有。

---

**最後更新**: 2026-09-07  
**維護者**: @thhsu01
