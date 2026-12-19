import sys, os, json, hashlib
os.chdir('/workspace/drpet-entry-suppoess')
sys.path.insert(0, 'tools')
import build_counts as bc
from openpyxl import Workbook
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter

rs = bc.fetch_responses()
ids = bc.resolve_questions()
d = json.load(open('counts.json'))
tot = 209 + d['rows']
upd = d['updated']
print('responses', len(rs), 'total', tot)

wb = Workbook()
ws = wb.active
ws.title = '요약'
ws.append(['닥터펫 사전 참여 명부'])
ws['A1'].font = Font(bold=True, size=14)
ws.append(['기준 시각', upd])
ws.append(['전체 참여 수(기준선 209 포함)', tot])
ws.append([])
ws.append(['초대 원장', '참여 수'])


def nm(k):
    return d['counts'].get(hashlib.sha256(k.encode()).hexdigest(), {}).get('n', 0)


for k in ['오상혁', '곡경문', '최춘기', '강은미']:
    ws.append([k, nm(k)])
ws.append([])
ws.append(['폼 응답(접수 원장) 수', len(rs)])
ws.append(['명단 줄 수', d.get('kept')])

ws2 = wb.create_sheet('접수 원장(폼 응답)')
ws2.append(['접수시각', '상함', '소속', '직함', '연락처', '유입경로', '소개 명단 줄수'])
rows = sorted(rs, key=lambda r: r['lastSubmittedTime'])
for r in rows:
    people = bc._answer(r, ids['people'])
    nlines = len([l for l in people.split('\n') if l.strip()])
    ws2.append([
        r['lastSubmittedTime'][:19].replace('T', ' '),
        bc._answer(r, ids['owner']).strip(),
        bc._answer(r, ids['org']).strip(),
        bc._answer(r, ids['role']).strip() if 'role' in ids else '',
        bc._answer(r, ids['phone']).strip() if 'phone' in ids else '',
        bc._answer(r, ids['from']).strip(),
        nlines,
    ])

ws3 = wb.create_sheet('소개 명단')
ws3.append(['접수시각', '초대 원장', '유입경로', '상함', '병원', '지역', '연락처', '원문'])
seen = set()
for r in rows:
    owner = bc._answer(r, ids['owner']).strip()
    frm = bc._answer(r, ids['from']).strip()
    t = r['lastSubmittedTime'][:19].replace('T', ' ')
    for line in bc._answer(r, ids['people']).split('\n'):
        line = ' '.join(line.split())
        if not line:
            continue
        key = (owner, line)
        if key in seen:
            continue
        seen.add(key)
        p = [x.strip() for x in line.split('/')]
        ws3.append([t, owner, frm,
                    p[0] if p else '',
                    p[1] if len(p) > 1 else '',
                    p[2] if len(p) > 2 else '',
                    p[3] if len(p) > 3 else '',
                    line])
print('명단줄', len(seen))

for sh, widths in ((ws, None), (ws2, [20, 16, 22, 12, 18, 12, 14]), (ws3, [20, 14, 12, 18, 22, 14, 18, 60])):
    if widths:
        for i, w in enumerate(widths, 1):
            sh.column_dimensions[get_column_letter(i)].width = w
    sh.freeze_panes = 'A2'

os.makedirs('/workspace/drpet-records', exist_ok=True)
out = '/workspace/drpet-records/닥터펫_사전참여_명부_2026-12-19_1912.xlsx'
wb.save(out)
print('saved', out, tot, upd)
