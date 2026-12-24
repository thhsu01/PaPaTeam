#!/usr/bin/env python3
"""足跡地圖（footprint.html）的資料產生器：把已完成行程的山頭與軌跡整理成 assets/footprint-data.js。

資料只有一個來源——各頁的 schedule、assets/tracks/ 的檔名與首頁的歷史紀錄清單；本檔只決定
**哪些航點算一座山頭**（PEAKS），座標與海拔一律照抄頁面，不另外手打。走完一趟新行程後：
在 PEAKS 加一列（沒有山頭就放進 NO_SUMMIT），再跑一次本工具。忘了跑或漏了頁，spec_sweep 會紅。

用法：python3 tools/build_footprint.py          寫 assets/footprint-data.js
      python3 tools/build_footprint.py --check  內容過期就回傳 1
"""
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from papa_common import chdir_root, schedule_objects
chdir_root()

OUT = 'assets/footprint-data.js'

# 頁名 → 算作山頭的航點（loc 的開頭）。2026-12-24 維護者裁定：有名字的山、峰、尖、嶺，
# 外加抹茶山（聖母山莊觀景台）、南火炎山、虎山 120 高地。
PEAKS = {
    'daluntouweishan': ['大崙尾山 (H', '大崙頭山 (H'],
    'daqitou': ['鵝尾山 (H'],
    'datongshan': ['大同山 (H', '青龍嶺', '鎮遠山', '秋壇山', '大棟山405'],
    'dinghu': ['頂湖山', '無尾崙'],
    'eweishan': ['鵝尾山 (H'],
    'henglingguidao': ['紗帽山 (H'],
    'huoyianshan': ['火炎山三角點', '南火炎山'],
    'hushan': ['虎山峰', '虎山 120 高地'],
    'jinmianshan': ['剪刀石'],
    'laojiujianshan': ['學頭坡山', '汐止鷹石尖', '老鷲尖南峰', '老鷲尖 (H'],
    'meihuashan': ['雙溪山', '梅花山西峰', '梅花山北峰', '梅花山 (主峰)', '梅花山南峰', '梅花山西南峰'],
    'mochashan': ['聖母山莊觀景台'],
    'nangangshan': ['南港山 (H', '九五峰 (H', '南港山南峰', '象山 (H'],
    'nanshijiao': ['外南勢角山', '牛埔頭山', '五尖山', '青春嶺', '南勢角山 (H'],
    'qixingshan': ['七星山主峰 (H', '七星山東峰'],
    'shanying': ['石灰坑山 (H', '望湖山', '彰埔坑山', '鶯歌石山'],
    'zhongzhengshan': ['中正山 (H'],
}
# 路線沒有登頂的山：地圖上用圓點標路線名。頁名 → (圓點放在哪個航點, 路線名)
NO_SUMMIT = {
    'caolingguidao': ('埡口觀景亭', '草嶺古道'),
    'jiantanshan': ('老地方觀機平台', '劍潭山'),
}
# 航點名（去掉括號標高後）→ 地圖上的山名
RENAME = {
    '大棟山405三角點': '大棟山', '聖母山莊觀景台 (抵達)': '抹茶山', '剪刀石': '金面山剪刀石',
    '汐止鷹石尖': '鷹石尖', '火炎山三角點': '火炎山', '外南勢角山（國旗嶺）': '國旗嶺',
    '梅花山 (主峰)': '梅花山', '彰埔坑山（樟普坑山）': '彰埔坑山',
}
# 沒有軌跡與詳情頁的行程（首頁 url 為 "#"）：位置經維護者確認後才填（2026-12-24 確認下列五筆）。
# 首頁卡片標題 → 旗子。name 已是上面某座山頭的，只把這趟日期併到那支旗子；
# 否則要給 lat／lng／ele／source，插一支空心旗。海拔取出處數值四捨五入。
OSM = 'https://www.openstreetmap.org/node/'
UNTRACKED_FLAGS = {
    '象山親山步道': {'name': '象山'},
    '豹山溪 + 虎山步道': {'name': '虎山峰'},
    '文間山步道': {'name': '文間山', 'lat': 25.092380, 'lng': 121.552254, 'ele': 183,
              'source': OSM + '2338392045'},
    '白鷺鷥山親山步道': {'name': '白鷺鷥山', 'lat': 25.078425, 'lng': 121.604093, 'ele': 142,
                  'source': OSM + '773904702'},
    '鯉魚山親山步道': {'name': '鯉魚山', 'lat': 25.095205, 'lng': 121.592580, 'ele': 222,
                'source': OSM + '4597349085'},
}


def _field(obj, key):
    m = re.search(r'\b' + key + r':\s*("(?:[^"\\]|\\.)*"|[^,}\n]+)', obj)
    return m.group(1).strip().strip('"') if m else None


def completed_cards():
    """首頁 data.completed 的卡片：[{title, date, url}]。"""
    s = open('index.html', encoding='utf-8').read()
    block = s[s.index('completed: ['):s.index('function renderUI')]
    return [{'title': t, 'date': d.replace('/', '-'), 'url': u} for t, d, u in
            re.findall(r'\{ title: "([^"]+)", date: "([\d/]+)".*?url: "([^"]*)" \}', block)]


def build():
    cards = completed_cards()
    by_url = {c['url']: c for c in cards if c['url'] != '#'}
    routes, peaks, errors = [], {}, []
    for f in sorted(glob.glob('assets/tracks/*.js'), key=lambda x: (x[-13:-3], x)):
        m = re.match(r'assets/tracks/(.+)-(\d{4}-\d{2}-\d{2})\.js$', f.replace(os.sep, '/'))
        page, date = m.group(1), m.group(2)
        if page not in PEAKS and page not in NO_SUMMIT:
            errors.append('%s 有軌跡但不在 PEAKS 或 NO_SUMMIT' % page)
            continue
        card = by_url.get(page + '.html')
        if not card:
            errors.append('首頁歷史紀錄找不到 %s.html 的卡片' % page)
            continue
        objs = schedule_objects(open(page + '.html', encoding='utf-8').read())

        def find(prefix):
            for o in objs:
                loc = _field(o, 'loc') or ''
                if loc.startswith(prefix) and '未走' not in loc:
                    return o, loc
            errors.append('%s 找不到航點「%s」' % (page, prefix))
            return None, None

        route = {'page': page, 'date': date, 'title': card['title'], 'track': '%s-%s' % (page, date)}
        if page in NO_SUMMIT:
            o, _ = find(NO_SUMMIT[page][0])
            if o:
                route['mark'] = {'name': NO_SUMMIT[page][1], 'lat': float(_field(o, 'lat')),
                                 'lng': float(_field(o, 'lng'))}
        routes.append(route)
        for prefix in PEAKS.get(page, []):
            o, loc = find(prefix)
            if not o:
                continue
            name = re.sub(r'\s*\(H[\d,]+m\)', '', loc)
            name = RENAME.get(name, name)
            xb = _field(o, 'xbaiyue')
            peak = peaks.setdefault(name, {'name': name, 'lat': float(_field(o, 'lat')),
                                           'lng': float(_field(o, 'lng')),
                                           'ele': int(float(_field(o, 'ele'))), 'xbaiyue': None, 'visits': []})
            if xb:
                peak['xbaiyue'] = int(xb) if xb.isdigit() else True
            peak['visits'].append({'date': date, 'page': page})
    untracked = []
    for c in sorted(cards, key=lambda c: c['date']):
        if c['url'] != '#':
            continue
        flag = UNTRACKED_FLAGS.get(c['title'])
        untracked.append({'date': c['date'], 'title': c['title'], 'flag': flag['name'] if flag else None})
        if not flag:
            continue
        peak = peaks.get(flag['name'])
        if not peak:
            if 'lat' not in flag:
                errors.append('UNTRACKED_FLAGS「%s」指到不存在的山頭又沒給座標' % c['title'])
                continue
            peak = peaks[flag['name']] = {'name': flag['name'], 'lat': flag['lat'], 'lng': flag['lng'],
                                          'ele': flag['ele'], 'xbaiyue': None, 'hollow': True,
                                          'source': flag['source'], 'visits': []}
        peak['visits'].append({'date': c['date'], 'title': c['title'], 'noTrack': True})
        peak['visits'].sort(key=lambda v: v['date'])
    unknown = set(UNTRACKED_FLAGS) - {u['title'] for u in untracked}
    if unknown:
        errors.append('UNTRACKED_FLAGS 有首頁找不到的行程：%s' % '、'.join(sorted(unknown)))
    if errors:
        raise ValueError('；'.join(errors))
    return {'routes': routes, 'peaks': list(peaks.values()), 'untracked': untracked}


def render():
    data = build()
    rows = []
    for key in ('routes', 'peaks', 'untracked'):
        body = ',\n'.join('  ' + json.dumps(x, ensure_ascii=False) for x in data[key])
        rows.append(' %s: [\n%s\n ]' % (key, body))
    return ('// 由 tools/build_footprint.py 產生，勿手改。\n'
            'window.PaPaFootprint = {\n' + ',\n'.join(rows) + '\n};\n')


def main():
    text = render()
    old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else None
    if '--check' in sys.argv:
        print('OK' if text == old else '%s 過期' % OUT)
        return 0 if text == old else 1
    open(OUT, 'w', encoding='utf-8').write(text)
    d = build()
    print('%s：%d 趟軌跡、%d 座山頭、%d 趟無軌跡' % (OUT, len(d['routes']), len(d['peaks']), len(d['untracked'])))
    return 0


if __name__ == '__main__':
    sys.exit(main())
