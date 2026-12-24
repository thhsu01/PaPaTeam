/* ============================================================
   爬爬小隊 — 行程詳情頁共用腳本
   ------------------------------------------------------------
   十個詳情頁各自帶著 92–287 行幾乎相同的 inline JS：地圖、圖表、
   航點卡、天氣、時間軸。同一段邏輯抄十遍的代價是實際發生過的——
   天氣代碼對照表寫了五份、五份都不完整，使用者因此看到「天氣代碼96」。

   本檔收「機制」，各頁只描述「差異」：
     schedule               ── 航點資料
     PaPaDetail.init({...}) ── 本頁的設定與少量小回呼；行程事實（trip）也在這裡宣告一次

   海拔圖與時間軸都已經收進來了，各頁只給領域旋鈕：
   Chart.js 藏在接縫後面（見 docs/adr/0001），時間軸以「欄位清單」為介面
   （layout／fields／emoji／hover），不再由各頁手寫 HTML 樣板；
   pos → emoji 的對照也是全站一份（POS_EMOJI），各頁只覆寫有意思的例外。
   導覽列、航點卡、天氣卡、已完成提示、兩個容器也收進來了（見 WIDGETS）：
   頁面只放 <div data-widget="…"> 掃載點，段落與散文仍是頁面自己的。

   載入順序：site.js → detail.js → 各頁 inline script。
   兩支共用檔都不可加 defer，否則各頁 inline script 會先跑。
   ============================================================ */

window.PaPaDetail = (function () {
  'use strict';

  var cfg = null;
  var map = null, chart = null, markers = [];
  var current = 0;

  // ── 工具 ──────────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }

  // 缺值寫成空字串，不是「不寫」：不寫會留著上一個航點的值，讀者看不出這一欄漏了。
  // advice 早就這樣做（見 updateWaypointCard），2026-09 第四輪把同一條推到七個欄位。
  function setText(id, value) {
    var el = $(id);
    if (el) el.textContent = value == null ? '' : value;
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // ── 小百岳 ────────────────────────────────────────────────
  // 小百岳是航點的屬性，不是 pos 的一個值——一座山可以同時是最高點與小百岳。
  // 資料寫成 xbaiyue: 13（有編號）或 xbaiyue: true（站上查不到編號時，不編一個出來）。
  // 表現分兩個通道：金色描邊（地圖、海拔圖、時間軸）與這個文字徽章（時間軸、航點卡、
  // 地圖 popup）。顏色刻意不是唯一通道。
  // 它不是填色而是描邊：填色講「這個航點是什麼」，描邊講「它另外還收集到了什麼」。
  // 對三種頁底（#fff／#f5f3ef／stone-50）的對比是 4.9／4.4／4.7，與其他航點的白環
  // 一眼分得出來。palette() 以 pal.ring 對外，同一個值不要再抄一份。
  var RING = '#a16207';

  function xbadge(wp) {
    if (!wp.xbaiyue) return '';
    return '⭐ 小百岳' + (wp.xbaiyue === true ? '' : ' #' + wp.xbaiyue);
  }

  // ── 航點卡 ────────────────────────────────────────────────
  function updateWaypointCard(i) {
    current = i;
    var wp = cfg.schedule[i];
    var card = cfg.card || {};

    setText('wp-pos-label', wp.pos + (wp.xbaiyue ? '　' + xbadge(wp) : ''));
    setText('wp-title', wp.loc);
    setText('wp-time', wp.time);
    setText('wp-ele', wp.ele);
    setText('wp-dist', wp.dist == null ? null : wp.dist.toFixed(2));
    setText('wp-desc', wp.desc);

    // 每個航點都必須有 advice（見 ARCHITECTURE.md）。這裡刻意不隱藏空的
    // 建議框——漏寫時就該在畫面上看得見，而不是被靜靜藏起來。
    var advice = $('wp-advice');
    if (advice) advice.textContent = wp.advice || '';

    if (map && markers.length) {
      // 選取時把該標記放大。map.selected: true 用預設（palette 半徑 +6、不透明；未選取的
      // 回到 palette 半徑與 0.92）。2026-09 之前六頁各寫一個 closure，選取半徑 12／14／15
      // 不等，未選取的半徑還各自重算一遍 palette 已經算過的東西——bishan 與 shiqiulinling
      // 一律縮回 6，起訖點原本的 9 在第一次點擊後就消失了。給函式仍可（huoyianshan 的
      // 大峽谷要 12），那是逃生口。
      var sel = cfg.map && cfg.map.selected;
      if (sel) {
        var spal = pal();
        markers.forEach(function (m, j) {
          var wp = cfg.schedule[j], n = cfg.schedule.length, on = j === i;
          m.setStyle(sel === true
            ? { radius: spal.radius(wp, j, n) + (on ? 6 : 0), fillOpacity: on ? 1 : 0.92 }
            : sel(wp, j, n, on));
        });
      }
      if (card.follow === 'pan') map.panTo([wp.lat, wp.lng]);
      else if (card.follow === 'popup' && markers[i]) markers[i].openPopup();
    }

    // 選取時卡片閃一下，讓使用者知道右側/下方內容換了
    if (card.flash) {
      var el = $('wp-card');
      if (el) {
        el.classList.add.apply(el.classList, card.flash);
        setTimeout(function () {
          el.classList.remove.apply(el.classList, card.flash);
        }, 500);
      }
    }

    if (card.onUpdate) card.onUpdate(wp, i);
  }

  function step(delta) {
    var n = cfg.schedule.length;
    var next = current + delta;
    // 兩種原有行為：家族 A 循環、家族 B 到頭就停。維持各頁原樣。
    if ((cfg.card && cfg.card.wrap) === 'cycle') next = (next + n) % n;
    else if (next < 0 || next >= n) return;
    updateWaypointCard(next);
  }

  // 航點配色只從 init 頂層拿。map/chart/timeline 各自的 palette 子旋鈕 2026-09 刪除：
  // 沒有任何頁在用，留著只是三份一樣的回退寫法。
  function pal() {
    return cfg.palette || palette({ accent: cssVar('--accent') });
  }

  // ── 地圖 ──────────────────────────────────────────────────
  function initMap() {
    var m = cfg.map;
    if (!m || !$('map') || typeof L === 'undefined') return;

    var opts = { preferCanvas: !!m.preferCanvas };
    if (m.center) { opts.center = m.center; opts.zoom = m.zoom; }
    map = L.map('map', opts);
    if (!m.center) map.setView(m.setView[0], m.setView[1]);

    // 圖磚出處是 OSM 授權條款要求的，不是版面偏好：全站一句，不設旋鈕。2026-09 之前
    // 14 頁同一句、2 頁少了「Leaflet |」、6 頁沒給就整個不掛——那是抄來的差異。
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                { attribution: 'Leaflet | © OpenStreetMap' }).addTo(map);

    // 候選／計畫行程只有航點，軌跡就是航點連成的直線；已走過的行程若留下
    // GPS 紀錄，就改畫實際軌跡——那條線會繞過航點之間看不出來的髮夾彎。
    var track = m.track || {};
    var pts = track.points ||
              (track.slice ? cfg.schedule.slice(track.slice[0], track.slice[1]) : cfg.schedule)
                .map(function (w) { return [w.lat, w.lng]; });
    var line = { color: track.color || cssVar('--accent'), weight: track.weight || 4,
                 opacity: track.opacity == null ? 0.85 : track.opacity };
    if (track.dashArray) line.dashArray = track.dashArray;
    L.polyline(pts, line).addTo(map);

    // 標記樣式由 palette 組出來，各頁不必再寫。2026-08-04 量測：21 頁的 marker
    // 逐字相同，唯一的分歧是 fillOpacity 的 0.9／0.92／1——那是抄來的差異，
    // 不是決定（0.9 與 0.92 肉眼分不出來）。統一為 0.92。
    // m.marker 保留為逃生口：huoyianshan 的大峽谷要加大半徑與換描邊。
    var mpal = pal();
    cfg.schedule.forEach(function (wp, i) {
      var style = m.marker
        ? m.marker(wp, i, cfg.schedule.length)
        : { radius: mpal.radius(wp, i, cfg.schedule.length),
            fillColor: mpal.color(wp, i, cfg.schedule.length),
            opacity: 1, fillOpacity: 0.92 };
      style.color = style.color || '#fff';
      style.weight = style.weight == null ? 2 : style.weight;
      // 小百岳的金環刻意覆寫頁面給的描邊——那是全站語意，不是這一頁的版面決定。
      // 半徑一併提到 8：一般航點是 6，套上 3 px 的環之後幾乎只剩環看得見。
      if (wp.xbaiyue) {
        style.color = mpal.ring;
        style.weight = 3;
        style.radius = Math.max(style.radius, 8);
      }
      var mk = L.circleMarker([wp.lat, wp.lng], style).addTo(map);
      if (m.popup) {
        mk.bindPopup('<strong>' + wp.loc + '</strong><br>⏱ ' + wp.time +
                     (wp.dist != null ? '<br>📏 ' + wp.dist.toFixed(2) + ' km' : '') + '<br>⛰ ' + wp.ele + ' m' +
                     (wp.xbaiyue ? '<br>' + xbadge(wp) : ''));
      }
      mk.on('click', function () { updateWaypointCard(i); });
      markers.push(mk);
    });
  }

  // ── 海拔剖面圖 ────────────────────────────────────────────
  /** 航點短名：海拔圖 x 軸上的顯示名稱。預設剝掉標高註記「(H643m)」，
      剝不乾淨的航點在 schedule 裡直接給 short——例外用資料表達，不是每頁一個格式化函式。 */
  function shortName(wp) {
    return wp.short || wp.loc
      // 標高註記有三種寫法：(H643m)、(H1,092m) 逗號、(標高 65m)
      .replace(/\s*[（(]\s*(?:[Hh]|標高)?\s*[\d.,]+\s*(?:m|M|公尺)?\s*[)）]/g, '')
      // 狀態註記：同一個地點在去回程各出現一次時用來區分，x 軸上是雜訊
      .replace(/\s*[（(](?:起點|終點|回程|去程|接駁|抵達|出發)[)）]/g, '')
      .trim();
  }

  /** 深合併：逃生口 advanced 用。陣列與非物件直接覆蓋，物件才往下併。 */
  function merge(base, extra) {
    if (!extra) return base;
    Object.keys(extra).forEach(function (k) {
      var a = base[k], b = extra[k];
      base[k] = (a && b && typeof a === 'object' && typeof b === 'object' &&
                 !Array.isArray(a) && !Array.isArray(b)) ? merge(a, b) : b;
    });
    return base;
  }

  // 海拔圖。各頁只給領域旋鈕，Chart.js 的設定樹完全由這裡組出來——
  // 換圖表庫只要改這一個函式，不是改 18 頁。理由見 docs/adr/0001。
  //
  //   elevationFloor  y 軸起點。市郊路線從 0 起讀得出爬升感；高山路線從 0 起
  //                   會浪費半張圖，所以設地板。這是編輯判斷，不可推導。預設 0。
  //   elevationMax    y 軸上限。不給就讓 Chart.js 自己算——它的刻度演算法挑的
  //                   數字（1092→1100、155→160）不是固定百分比，推導反而會改掉畫面。
  //   lineColor       剖面線的顏色。預設 --accent；四頁改用較深的 --accent-deep、
  //                   一頁改用較淺的 --accent-light。刻意不自動採用 --accent-deep：
  //                   bishan 與 mochashan 有定義它卻沒拿來當線色，自動套用會改到它們。
  //   fillAlpha       線下填色的濃度。預設 0.1，兩頁用 0.05。
  //   fillColor       線下填色的顏色。預設 --accent（與 lineColor 分開——
  //                   四頁的線較深但填色仍是主色）。只有 shiqiulinling 兩者同色。
  //   advanced        逃生口，深合併進最終的 Chart.js 設定。
  function initChart() {
    var c = cfg.chart || {};
    if (!$('elevation-chart') || typeof Chart === 'undefined') return;

    var accent = cssVar('--accent');

    var line = c.lineColor ? (cssVar(c.lineColor) || c.lineColor) : accent;
    // 填色與線色是兩件事：四頁的線用較深的 --accent-deep，填色卻仍是 --accent。
    // 所以填色預設走 accent，只有 shiqiulinling 兩者刻意同色，用 fillColor 指定。
    var fillC = c.fillColor ? (cssVar(c.fillColor) || c.fillColor) : accent;
    var cpal = pal();
    var y = { title: { display: true, text: '海拔 (m)' },
              grid: { color: '#f0ede8' },
              min: c.elevationFloor == null ? 0 : c.elevationFloor };
    if (c.elevationMax != null) y.max = c.elevationMax;

    var opts = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: {
          label: function (ctx) { return '海拔: ' + ctx.parsed.y + ' m'; },
          title: function (ctx) { return ctx[0].label; }
        } }
      },
      scales: { y: y, x: { ticks: { maxRotation: 35, font: { size: 10 } }, grid: { display: false } } },
      // 滑過圖表即選取該航點。原本只有四頁有（且四頁一字不差），2026-08-04 起全站預設。
      onHover: function (e, el) { if (el.length > 0) updateWaypointCard(el[0].index); }
    };

    chart = new Chart($('elevation-chart').getContext('2d'), {
      type: 'line',
      data: {
        labels: cfg.schedule.map(shortName),
        datasets: [{
          label: '海拔 (m)',
          data: cfg.schedule.map(function (w) { return w.ele; }),
          borderColor: line,
          borderWidth: 2.5,
          pointRadius: 5,
          // 資料點顏色與地圖標記、時間軸圓點是同一個決定，走同一個 palette。
          // 沒給就用本頁主色建一個預設的。
          pointBackgroundColor: cfg.schedule.map(function (w, i) {
            return cpal.color(w, i, cfg.schedule.length);
          }),
          // 小百岳的金環。沒有這兩行時 Chart.js 讓資料點的描邊沿用 dataset 的
          // borderColor 與 borderWidth（線色與 2.5），所以非小百岳一律填回那兩個值，
          // 免得整批資料點的描邊被這次改動悄悄換掉。
          pointBorderColor: cfg.schedule.map(function (w) { return w.xbaiyue ? cpal.ring : line; }),
          pointBorderWidth: cfg.schedule.map(function (w) { return w.xbaiyue ? 4 : 2.5; }),
          fill: true,
          backgroundColor: alpha(fillC, c.fillAlpha == null ? 0.1 : c.fillAlpha),
          tension: 0.35
        }]
      },
      options: merge(opts, c.advanced)
    });
  }

  function alpha(hex, a) {
    var h = hex.replace('#', '');
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ', ' + parseInt(h.slice(2, 4), 16) +
           ', ' + parseInt(h.slice(4, 6), 16) + ', ' + a + ')';
  }

  // ── 時間軸 ────────────────────────────────────────────────
  // 介面是「要顯示哪些欄位」，不是一段 HTML 樣板。2026-08-04 量測：18 頁手寫了
  // 201 行樣板，結構其實只有兩種家族（12 頁行列式、6 頁卡片式），真正因頁而異的
  // 只有欄位組合與圓點語意；其餘差異是世代殘留——同一種按鈕有三種圓角、
  // 同一個間距有 mb-8／mb-10／mb-12 三種寫法。
  //
  // 「原估時間」不設旋鈕：有 wp.plan 且與實走不同就標，沒有就不標。例外用資料
  // 表達，跟航點短名的 short 是同一條規則。
  // pos → emoji 的全站表。2026-09 之前 11 頁各自寫一份，同一個 pos 在不同頁配不同 emoji
  // （最高點就有四種），而且大多是抄來的差異不是決定。這裡取各頁的多數當預設；
  // 頁面 timeline.emoji 給 true 就用它，給物件則疊在上面——那是留給有意思的例外：
  // 在捷運站集合的頁把集合起點寫成 🚇、剪刀石那頁把最高點寫成 ✂️。
  // pos 是各頁的敘事標籤不是詞彙（全站 80 種，54 種只出現一次），所以表上沒有的
  // pos 顯示 📍；開了 emoji 的頁若有 pos 落到 📍，spec_sweep 會提醒。
  var POS_EMOJI = {
    '終點': '🏁', '回程終點': '✅', '終點解散': '🏁',
    '最高點': '🏔️', '山頂': '🗻', '副峰': '⛰️', '稜線山頭': '🌿', '山頭': '🌿',
    '集合起點': '🚩', '集合地點': '🚩', '起登點': '🚉', '起點': '🚩',
    '步道口': '🚪', '入山口': '🥾', '入山點': '🥾', '出山口': '🚶', '出口': '🚶', '轉換路段': '↔️', '公車站': '🚌',
    '展望台': '🏙️', '展望點': '🌄', '展望岩': '🌄', '觀景點': '🌄', '瞭望台': '🔭',
    '觀機平台': '✈️', '觀景亭': '🛖', '涼亭': '⛱️', '景觀亮點': '🌿',
    '休息點': '🌳', '休息據點': '🌳', '休憩點': '⛱️', '午餐大休': '🍱', '補給點': '🏪',
    '公園': '🌳', '森林步道': '🌲', '老樹': '🍁', '古圳橋': '🌉', '岔路口': '🔀',
    '緩上段': '🚶', '岩壁': '🧗', '地質奇觀': '🪨', '天然岩洞': '🕌',
    '古蹟': '🏛️', '地標': '🏛️', '歷史廟宇': '🏛️', '歷史遺跡': '🏺', '信仰地標': '🙏', '慶功': '🍔'
  };

  function emojiTable(t) {
    if (!t.emoji) return null;
    if (t.emoji === true) return POS_EMOJI;
    var m = {};
    Object.keys(POS_EMOJI).forEach(function (k) { m[k] = POS_EMOJI[k]; });
    Object.keys(t.emoji).forEach(function (k) { m[k] = t.emoji[k]; });
    return m;
  }

  var FIELD = {
    desc: function (wp) { return wp.desc; },
    dist: function (wp) { return wp.dist == null ? '' : '累計 ' + wp.dist.toFixed(2) + ' km'; },
    ele:  function (wp) { return wp.ele == null ? '' : '海拔 ' + wp.ele + ' m'; }
  };

  function renderTimeline() {
    var t = cfg.timeline;
    var container = $('timeline-container');
    if (!t || !container) return;

    var n = cfg.schedule.length;
    var tpal = pal();
    var fields = t.fields || ['desc'];
    var emoji = emojiTable(t);
    var card = t.layout === 'card';
    // 行列式的滑過方向由該段的底色決定：暖底頁（--page-bg）提亮，
    // bg-stone-50 的頁壓深。兩個方向都看得出來，統一成一個反而有一半會消失。
    var cls = card
      ? 'relative flex items-start mb-8 group cursor-pointer pl-8'
      : 'relative mb-8 waypoint-card cursor-pointer p-3 rounded-xl transition-all ' +
        (t.hover === 'darken' ? 'hover:bg-stone-100' : 'hover:bg-white/60');

    cfg.schedule.forEach(function (wp, i) {
      var body = fields.map(function (f) { return FIELD[f] ? FIELD[f](wp) : ''; })
                       .filter(Boolean).join(' · ');
      var tag = (emoji ? (emoji[wp.pos] || '📍') + ' ' : '') + wp.pos;
      var plan = (wp.plan && wp.plan !== wp.time)
        ? '<span class="font-mono text-xs text-stone-600">(原估 ' + wp.plan + ')</span>' : '';
      var dot = tpal.color(wp, i, n);
      // 警示地形是全站唯一「要讀者主動留意」的語意，所以在時間軸上會脈動。
      // 這是規則不是逐頁掛的 class——huoyianshan 的大峽谷原本自己寫 animate-pulse，
      // 收進來之後任何一頁把某個 pos 標成警示地形都會有同樣的提示。
      var pulse = dot.toLowerCase() === tpal.warn ? ' animate-pulse' : '';
      // 小百岳：金環（加粗，不只換色）＋ pos 藥丸旁的文字徽章。兩個通道。
      var ringStyle = wp.xbaiyue ? ' border-color:' + tpal.ring + '; border-width:3px;' : '';
      var badge = wp.xbaiyue
        ? '<span class="text-xs font-bold px-2 py-0.5 rounded-full" ' +
          'style="color:' + tpal.ring + '; background:' + alpha(tpal.ring, 0.12) + ';">' + xbadge(wp) + '</span>'
        : '';

      // 兩種版面同形，只差外層包裝與字級：圓點 → 時刻列（時刻＋原估＋pos 藥丸＋
      // 小百岳徽章）→ 地點 → 主體。共用的部分只寫一次，差異集中在 K 這張表。
      var K = card
        ? { dot:  'w-4 h-4 rounded-full border-2 border-white group-hover:scale-125 transition-all',
            row:  'flex flex-wrap justify-between items-center gap-2 mb-1',
            time: 'text-lg font-black text-stone-800',
            pill: 'text-[10px] font-black text-stone-600 bg-stone-100 px-2 py-0.5 rounded uppercase',
            loc:  'font-bold text-stone-700 text-sm mb-1', locTag: 'h4',
            body: 'text-[11px] text-stone-600 leading-relaxed' }
        : { dot:  'absolute -left-8 top-1 w-4 h-4 rounded-full border-2 border-white shadow-sm',
            row:  'flex items-center gap-2 mb-1 flex-wrap',
            time: 'font-mono font-bold text-sm accent-text',
            pill: 'text-xs text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full',
            loc:  'font-bold text-stone-800', locTag: 'div',
            body: 'text-xs text-stone-600 mt-0.5' };

      var dotHtml = '<div class="' + K.dot + pulse + '" style="background:' + dot + ';' + ringStyle + '"></div>';
      var inner =
        '<div class="' + K.row + '">' +
          '<span class="' + K.time + '">' + wp.time + '</span>' + plan +
          '<span class="' + K.pill + '">' + tag + '</span>' + badge +
        '</div>' +
        '<' + K.locTag + ' class="' + K.loc + '">' + wp.loc + '</' + K.locTag + '>' +
        (body ? '<div class="' + K.body + '">' + body + '</div>' : '');

      var div = document.createElement('div');
      div.className = cls;
      div.innerHTML = card
        ? '<div class="absolute left-0 w-12 flex justify-center z-[1001] pt-1">' + dotHtml + '</div>' +
          '<div class="w-full bg-white p-5 rounded-2xl border border-stone-200 card-hover transition-all text-left">' +
            inner +
          '</div>'
        : dotHtml + inner;

      div.onclick = function () {
        updateWaypointCard(i);
        var target = $('map-section');
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      };
      container.appendChild(div);
    });
  }

  // ── 共用區塊 ──────────────────────────────────────────────
  // 導覽列、已完成提示、天氣卡、航點卡、海拔圖容器、時間軸容器：22 頁各自手寫，
  // 2026-09 量測分別有 5／3／7／9／3／1 種寫法，而 spec_sweep 用十來條規則在防它們
  // 漂移——檢查器在做模組該做的事。現在頁面只放掃載點 <div data-widget="wp-card">，
  // 這裡填正規 markup（以 2026-08 照規格從零建的那個家族為準）。
  //
  // 掃載點自己沒寫 class 就套正規 class；有寫就保留——那是給「格子屬於頁面版面」
  // 的情況用的逃生口（舊世代把天氣卡放在自己的資訊卡網格裡），跟 map.marker 同一種性質。
  // 紀錄頁與候選頁的差異（第五鍵的文字、航點卡的時間標籤、要不要已完成提示）
  // 由 trip 有無推導，不再各頁手寫。
  var NAV = [['overview', '行程總覽'], ['map-section', '路線圖'], ['elevation', '海拔剖面'],
             ['spots', '景點介紹'], ['timeline', null]];   // 第五鍵依頁面性質，見下

  // 紀錄頁＝有實走里程。不能只看 trip.date：計畫頁也有日期（天氣卡要用），
  // 但它的第五鍵該是「預估進度」、航點卡該標「預計時間」——2026-09 的審查抓到這個矛盾。
  function isRecord() { return !!(cfg.trip && cfg.trip.km != null); }

  var WIDGETS = {
    nav: {
      cls: 'fixed top-0 w-full z-50 bg-white/80 backdrop-blur border-b border-stone-200/50',
      attrs: { 'aria-label': '頁面導覽' },
      html: function () {
        var record = isRecord();
        return '<div class="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">' +
          '<a href="index.html" class="flex items-center gap-2 hover:opacity-80 transition-opacity" aria-label="爬爬小隊首頁">' +
            '<span class="w-9 h-9 rounded-full bg-emerald-700 flex items-center justify-center text-white font-bold text-base flex-shrink-0">爬</span>' +
            '<span class="font-bold text-stone-800 tracking-tight text-lg">爬爬小隊</span>' +
            (record ? '<span class="text-stone-600 text-xs hidden sm:inline font-medium"><span data-trip="date"></span> 活動紀錄</span>' : '') +
          '</a>' +
          '<div class="flex gap-1 overflow-x-auto">' +
            NAV.map(function (n) {
              var label = n[1] || (record ? '實走紀錄' : '預估進度');
              return '<button onclick="document.getElementById(\'' + n[0] + '\').scrollIntoView({behavior:\'smooth\'})" ' +
                     'class="nav-btn text-xs px-3 py-1.5 rounded-full text-stone-600 hover:bg-stone-200 whitespace-nowrap" ' +
                     'aria-label="滾動到' + label + '">' + label + '</button>';
            }).join('') +
          '</div></div>';
      }
    },
    // 路線插圖：assets/img/<頁名>.webp，和首頁卡片是同一張。圖是 AI 依文字畫的，沒有對照
    // 實景，所以固定帶一行說明。頁名對不到圖（還沒畫的新頁）就整塊拿掉，不留破圖。
    cover: {
      cls: 'route-cover',
      html: function () {
        var name = document.title.replace(/ — 爬爬小隊$/, '');
        return '<img src="assets/img/' + pageName() + '.webp" alt="' + name.replace(/"/g, '&quot;') + ' 手繪插圖" ' +
          'width="1200" height="675" onerror="this.parentNode.remove()">' +
          '<p>插圖為 AI 繪製，非實景</p>';
      }
    },
    // 只有紀錄頁有；候選頁的掃載點會被拿掉，免得留一個空框
    notice: {
      skip: function () { return !isRecord(); },
      cls: 'hidden mb-6 max-w-2xl bg-stone-100 border-l-4 border-stone-400 rounded-xl px-5 py-4 flex items-start gap-3',
      attrs: { id: 'trip-past-notice' },
      html: function () {
        return '<span class="text-2xl mt-0.5" aria-hidden="true">🗂️</span><div>' +
          '<div class="font-bold text-stone-800 text-base mb-1">此行程已完成</div>' +
          '<p class="text-sm text-stone-700 leading-relaxed">時刻與里程來自 <span data-trip="date"></span> 當天的 GPS 軌跡，' +
          '地圖上的線就是實際走過的路。天氣卡顯示的是今日天氣，不是當天的。</p></div>';
      }
    },
    weather: {
      cls: 'stat-card rounded-2xl p-4 shadow-sm',
      html: function () {
        // 初值就依日期判斷：行程日還沒到才是「天氣預報」。紀錄頁一律先寫「天氣預報」
        // 是 2026-09 審查抓到的錯——取不到資料時整頁就停在那個字。
        var future = tripDate() && tripDate() >= todayISO();
        return '<div class="text-xs text-stone-600 mb-1" id="weather-label">' + (future ? '天氣預報' : '今日天氣') + '</div>' +
          '<div class="font-bold text-stone-800" id="weather-main">載入中...</div>' +
          '<div class="text-xs text-stone-600 mt-1" id="weather-sub">正在取得資料</div>';
      }
    },
    'wp-card': {
      cls: 'bg-stone-50 rounded-2xl p-6 border border-stone-100',
      attrs: { id: 'wp-card' },
      html: function () {
        var btn = 'class="w-10 h-10 rounded-full bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 ' +
                  'flex items-center justify-center text-sm min-w-[44px] min-h-[44px]"';
        return '<div class="text-xs text-stone-600 uppercase tracking-widest mb-3" id="wp-pos-label"></div>' +
          '<div class="flex items-center gap-3 mb-3">' +
            '<button onclick="prevWaypoint()" ' + btn + ' aria-label="上一個航點">&lt;</button>' +
            '<h3 class="text-lg font-bold text-stone-900 flex-1" id="wp-title"></h3>' +
            '<button onclick="nextWaypoint()" ' + btn + ' aria-label="下一個航點">&gt;</button>' +
          '</div>' +
          '<div class="flex gap-4 mb-3 text-sm text-stone-600">' +
            '<span>' + (isRecord() ? '實際時間' : '預計時間') + ' <strong class="text-stone-800" id="wp-time"></strong></span>' +
            '<span>累計里程 <strong class="text-stone-800" id="wp-dist"></strong> km</span>' +
            '<span>海拔 <strong class="text-stone-800" id="wp-ele"></strong> m</span>' +
          '</div>' +
          '<p class="text-base text-stone-700 mb-3" id="wp-desc"></p>' +
          '<div class="rounded-xl p-3 accent-box">' +
            '<div class="text-xs font-medium mb-1 accent-text">隊友建議</div>' +
            '<p class="text-xs accent-text" id="wp-advice"></p>' +
          '</div>';
      }
    },
    chart: {
      cls: 'chart-container bg-white rounded-2xl p-4 shadow-sm border border-stone-100',
      attrs: { role: 'region', 'aria-label': '海拔高度剖面圖' },
      html: function () { return '<canvas id="elevation-chart" role="img" aria-label="顯示登山路線的海拔變化"></canvas>'; }
    },
    timeline: {
      cls: function () { return cfg.timeline && cfg.timeline.layout === 'card' ? 'relative pl-6' : 'relative pl-12'; },
      attrs: { id: 'timeline-container' },
      html: function () { return '<div class="timeline-line"></div>'; }
    }
  };

  function mountWidgets() {
    var els = document.querySelectorAll('[data-widget]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], w = WIDGETS[el.getAttribute('data-widget')];
      if (!w) continue;                       // 名字寫錯由 spec_sweep 擋，這裡不猜
      if (w.skip && w.skip()) { el.parentNode.removeChild(el); continue; }
      el.innerHTML = w.html();
      if (!el.className) el.className = typeof w.cls === 'function' ? w.cls() : w.cls;
      for (var k in w.attrs) el.setAttribute(k, w.attrs[k]);
    }
  }

  // ── 行程事實 ──────────────────────────────────────────────
  // 一趟行程的日期、里程、時長、爬升、最高點，在頁內各出現六到八次（導覽副標、
  // 日期戳、統計列、已完成提示、頁腳…）。2026-08 量測 16 個已完成頁共 165 處手打，
  // 靠 fact_check.py 交叉核對才沒有自相矛盾——那是在替一個不存在的模組把關。
  // 現在只在 init 的 trip 宣告一次，版面上放 data-trip="date:md" 這類槽，這裡填。
  // 冒號後面是格式，沒寫就用第一個：
  //   date      ymd 2024/04/20 · md 4月20日 · zh 2024 年 4 月 20 日 · slash 4/20
  //   km        4.68
  //   duration  hm 3:26 · zh 3 小時 26 分 · h 3 · m 26（單位另外排版時拆兩槽）
  //   gain / summit  整數原樣
  // <title>、<meta description> 與首頁卡片仍是手寫的——那是給爬蟲看的，JS 填不到；
  // 那幾處由 fact_check 對著 trip 核對。沒宣告的事實槽會留空：漏寫就該看得見。
  var TRIP_FORMAT = {
    date: {
      ymd:   function (d) { var p = d.split('-'); return p[0] + '/' + p[1] + '/' + p[2]; },
      md:    function (d) { var p = d.split('-'); return (+p[1]) + '月' + (+p[2]) + '日'; },
      zh:    function (d) { var p = d.split('-'); return p[0] + ' 年 ' + (+p[1]) + ' 月 ' + (+p[2]) + ' 日'; },
      slash: function (d) { var p = d.split('-'); return (+p[1]) + '/' + (+p[2]); }   // 散文裡的「4/20 當天」
    },
    km:       { n: function (v) { return Number(v).toFixed(2); } },
    duration: {
      hm: function (v) { return v; },
      // 整點不寫「0 分」（hushan 的 2:00 是「全程 2 小時」）；分鐘不補零，跟 m 一致——
      // huoyianshan 先前同頁一邊「5 小時 7 分」一邊「5小時07分鐘」
      zh: function (v) { var p = v.split(':'); return (+p[0]) + ' 小時' + (+p[1] ? ' ' + (+p[1]) + ' 分' : ''); },
      // 舊世代統計區把單位另外排版：4<span>小時</span>45<span>分鐘</span>，所以拆成兩槽
      h:  function (v) { return String(+v.split(':')[0]); },
      m:  function (v) { return String(+v.split(':')[1]); }
    },
    gain:   { n: String },
    summit: { n: String }
  };

  function tripDate() { return cfg.trip ? cfg.trip.date : null; }

  function fillTrip() {
    var t = cfg.trip;
    if (!t) return;
    var els = document.querySelectorAll('[data-trip]');
    for (var i = 0; i < els.length; i++) {
      var spec = els[i].getAttribute('data-trip').split(':');
      var fmts = TRIP_FORMAT[spec[0]];
      if (!fmts || t[spec[0]] == null) continue;
      var f = fmts[spec[1] || Object.keys(fmts)[0]];
      if (f) els[i].textContent = f(t[spec[0]]);
    }
  }

  // ── 實走軌跡 ──────────────────────────────────────────────
  // 軌跡檔名裡的日期原本是頁面上的第三份日期：<script src> 一次、PaPaTracks 的鍵
  // 一次。現在由 trip.date 推導——map.track 給了樣式但沒給 points，就在畫地圖之前
  // 載入 assets/tracks/<頁名>-<日期>.js。找不到就退回航點直線，並在主控台說一聲。
  function pageName() {
    return (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  }

  function loadTrack() {
    var t = cfg.map && cfg.map.track;
    var date = tripDate();
    if (!t || t.points || t.slice || !date) return Promise.resolve();
    var key = pageName() + '-' + date;
    if (window.PaPaTracks && window.PaPaTracks[key]) {
      t.points = window.PaPaTracks[key];
      return Promise.resolve();
    }
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'assets/tracks/' + key + '.js';
      s.onload = function () { t.points = window.PaPaTracks && window.PaPaTracks[key]; resolve(); };
      s.onerror = function () { console.warn('找不到軌跡檔 assets/tracks/' + key + '.js，改畫航點直線'); resolve(); };
      document.head.appendChild(s);
    });
  }

  // ── 天氣 ──────────────────────────────────────────────────
  // 兩種情境：有行程日的查該日預報，沒日期的候選行程顯示今日天氣。
  function markTripPast(todayISO) {
    var date = tripDate();
    if (date && todayISO && date < todayISO) {
      var el = $('trip-past-notice');
      if (el) el.classList.remove('hidden');
    }
  }

  function tripMD() { return TRIP_FORMAT.date.slash(tripDate()); }

  function todayISO() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' }); }

  function val(arr, i) {
    if (!arr) return null;
    var v = arr[i];
    return (v == null || (typeof v === 'number' && isNaN(v))) ? null : v;
  }

  async function fetchWeather() {
    var w = cfg.weather;
    if (!w) return;
    var main = $('weather-main');
    var sub = $('weather-sub');
    var label = $('weather-label');
    if (!main) return;

    var date = tripDate();
    var days = date ? 16 : 1;

    // 只給經緯度時，Open-Meteo 用它自己地形網格的高度，山區常常差很多。
    // 傳實際海拔可讓它做高度降尺度，拿到的才是那個高度的預報。
    // 一律取行程最高點——那是最冷、風最大的地方，對行前判斷是保守的一側。
    // 2026-09 第四輪拿掉 weather.elevation 旋鈕：22 頁沒有一頁給過，而文件卻寫「必須帶」。
    var elev = cfg.schedule
      ? Math.max.apply(null, cfg.schedule.map(function (x) { return x.ele; }))
      : null;

    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + w.lat + '&longitude=' + w.lng +
              (elev != null ? '&elevation=' + elev : '') +
              '&daily=weathercode,temperature_2m_max,temperature_2m_min' +
              ',apparent_temperature_max,apparent_temperature_min,precipitation_probability_max' +
              '&timezone=Asia/Taipei&forecast_days=' + days;
    try {
      var data = await (await fetch(url)).json();
      var idx = 0, subText = w.subText || '', labelText = null;

      if (date) {
        var found = data.daily.time.indexOf(date);
        markTripPast(data.daily.time[0]);   // 視窗第一天即今日
        if (found !== -1) {
          idx = found;
          labelText = tripMD() + ' 天氣預報';
          subText = tripMD() + ' 行程日預報';
        } else {
          labelText = '今日天氣';
          // 行程日已過卻說「尚遠」是先前實際出現過的錯誤文案
          subText = date < data.daily.time[0]
                    ? '行程日已過，顯示今日天氣' : '行程日尚遠，顯示今日天氣';
        }
      }

      var text = window.PaPaWeather.text(data.daily.weathercode[idx]);
      var lo = Math.round(data.daily.temperature_2m_min[idx]);
      var hi = Math.round(data.daily.temperature_2m_max[idx]);
      // 溫度的寫法是共用區塊的事，不設旋鈕：先前四頁多寫 °C、兩頁把「–」換成「 - 」，都是抄來的差異
      main.textContent = text + ' ' + lo + '°–' + hi + '°';

      // 體感與降雨機率是附加資訊，接在副標後面。
      // 實測 16 天視窗內兩者都有值，但仍逐項確認才顯示——欄位若因模型或
      // 參數組合而缺席，寧可整項不出現，也不要讓 null 變成畫面上的 NaN。
      var extra = [];
      var fl = val(data.daily.apparent_temperature_min, idx);
      var fh = val(data.daily.apparent_temperature_max, idx);
      if (fl != null && fh != null) {
        extra.push('體感 ' + Math.round(fl) + '°–' + Math.round(fh) + '°');
      }
      var pop = val(data.daily.precipitation_probability_max, idx);
      if (pop != null) extra.push('降雨 ' + Math.round(pop) + '%');

      if (sub) {
        var line = [subText].concat(extra).filter(Boolean).join(' · ');
        if (line) sub.textContent = line;
      }
      if (label && labelText) label.textContent = labelText;
      main.classList.remove('loading-pulse', 'weather-pulse');
    } catch (e) {
      // 天氣取不到時仍要判斷行程是否已過，故以本地日期作為後備
      markTripPast(todayISO());
      main.textContent = '天氣資料暫無法取得';
      if (sub) sub.textContent = '請稍後再試';
      main.classList.remove('loading-pulse', 'weather-pulse');
    }
  }

  // ── 航點配色 ──────────────────────────────────────────────
  // 「這個航點該是什麼顏色」原本在每頁寫三次：地圖標記、圖表資料點、時間軸圓點。
  // 寫三次就會漂——2026-08-04 發現 caolingguidao 加了「集合地點」之後只更新了
  // 地圖那份，同一個航點在地圖上是端點色、在圖表上卻是一般色。
  //
  // 這裡只收「規則」，各頁只給三樣：主色 accent、哪個 pos 算山頂（isPeak，預設「最高點」；
  // jiantanshan 是觀機平台、hushan 是瞭望台）、以及最多一層的第三種語意 extra。
  // 山頂綠與一般航點的石色是全站語意色，不開旋鈕——2026-09 之前 peak／stone／isEnd 都可覆寫，
  // 22 頁沒有一頁用過，而 peak 給了別的值還會被 spec_sweep 擋。回傳的也只有兩個規則
  // （color、radius）與兩個要在別處引用的語意色（warn、ring）。
  // 全站語意色。WARN 對外匯出（見下方 return）：頁面要把某個 pos 標成警示地形時
  // 寫 extra: { '大峽谷': PaPaDetail.WARN }，不要抄那串十六進位——時間軸的脈動是靠
  // 「顏色等於 warn」認出來的，抄錯一個字就靜靜失效（2026-09 第四輪審查）。
  var PEAK = '#7c9e52', STONE = '#a09080', WARN = '#ef4444';
  function palette(opt) {
    var warn   = WARN;                     // 全站語意色：警示地形。以 extra 指給某個 pos
    var accent = opt.accent;               // 本頁主色，用於起訖點
    var isPeak = opt.isPeak || function (wp) { return wp.pos === '最高點'; };
    function isEnd(wp, i, n) { return i === 0 || i === n - 1; }
    // 有些路線有第三種值得標的東西——datongshan 的展望台、nanshijiao 的信仰地標。
    // 以 { pos: 顏色 } 表達，優先序在山頂之後、起訖點之前。刻意只開一層：
    // 再多下去就變回「每頁一套配色」，那正是要收掉的東西。
    var extra = opt.extra || null;
    function colorOf(wp, i, n) {
      if (isPeak(wp)) return PEAK;
      if (extra && Object.prototype.hasOwnProperty.call(extra, wp.pos)) return extra[wp.pos];
      return isEnd(wp, i, n) ? accent : STONE;
    }
    return {
      warn: warn, ring: RING,
      color:  colorOf,
      radius: function (wp, i, n) { return isEnd(wp, i, n) ? 9 : isPeak(wp) ? 8 : 6; }
    };
  }

  // ── 對外介面 ──────────────────────────────────────────────
  return {
    palette: palette,
    WARN: WARN,          // 警示地形的全站語意色，給 palette({ extra }) 用
    cssVar: cssVar,      // 頁面腳本要拿 :root 的色值（canvas 不解析 CSS 變數）；不要各頁自己寫一份
    init: function (options) {
      cfg = options;

      window.prevWaypoint = function () { step(-1); };
      window.nextWaypoint = function () { step(1); };
      window.updateWaypointCard = updateWaypointCard;
      // 並非每頁都有導航鍵（shiqiulinling 就沒有），沒設 nav 就不掛
      if (cfg.nav) {
        window.openNavigation = function () {
          window.open('https://www.google.com/maps/dir/?api=1&destination=' +
                      cfg.nav[0] + ',' + cfg.nav[1], '_blank');
        };
      }

      // 天氣卡是共用區塊之一，要等掃載點填好才有元素可寫，所以也排在 DOMContentLoaded
      window.addEventListener('DOMContentLoaded', function () {
        mountWidgets();
        fillTrip();
        if (cfg.weather) fetchWeather();
        loadTrack().then(function () {
          initMap();
          initChart();
          renderTimeline();
          updateWaypointCard(0);
        });
      });
    },
    // 只給 tools/regress 量標記樣式用；map 與 chart 先前也曝露，全站沒人讀，2026-09 拿掉
    get markers() { return markers; }
  };
})();
