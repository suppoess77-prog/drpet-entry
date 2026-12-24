#!/usr/bin/env python3
"""drpet-entry 사전 참여 폼 응답을 '내 링크로 참여한 분' 카운터용 counts.json으로 집계한다.

입력
  - 구글 폼 1fXwnWWJf1bTAEFHkAXwj5EnTa5DWFcEuRfpsoXoNW3s 응답 (gog --readonly forms responses list)
  - intro.html 새 구글 폼 1sxT7l5xY5dhDBF7A6RXS30XuQnxO1C6T4_uyVdjS9gI 응답도 함께 읽어 합산한다.
  - 2026-12-18 구 11문항 폼 169-0INcvfjba9OXfjQ1xXextu4FJ0ZEr6UsA12tD5xQ 응답도 함께 읽는다(2026-12-22~).
    기존 entry·intro 응답과 휴대전화 또는 성함이 같은 응답은 빼서 두 번 세지 않는다.
    초대자(초대해 주신 분)가 비어 있으면 '닥터펫'으로 본다.
  - 또는 --fixture 파일 (테스트용: {"responses": [...]} 또는 응답 배열)

출력 counts.json
  {"updated": "2026-12-19T14:20:00+09:00",
   "total": 폼으로 참여한 서로 다른 제출자 수(전체 고유, 초대자 무관),
   "counts": {"<sha256(정규화한 초대자 성함)>": {
       "n": 제출자 수(1·2·3차 합), "nu": 휴대전화 기준 중복 제거 고유 인원(1·2·3차 합), "people": 명단 인원,
       "t1": 1차 제출자 수, "t2": 2차, "t3": 3차,
       "p1": 1차 명단 인원, "p2": 2차, "p3": 3차}}}

원칙
  - 공개 파일에는 집계 수치와 이름의 SHA-256 해시만 넣는다.
    전화번호·면허번호·소개 명단 내용·소속·제출자 성함은 파일에 쓰지 않는다.
  - 초대자 = 응답의 "링크를 보내주신 분 성함" 값을 normalize_name 한 것.
    n      = 그 링크로 들어와 제출한 서로 다른 사람(소개자(파트너) 성함) 수
    nu     = 그 라인(t1·t2·t3) 인원을 휴대전화 번호 기준으로 중복 제거한 고유 인원
             (번호가 없는 사람은 성함으로 1명씩. 번호는 파일에 쓰지 않고 수만 낸다)
    people = 그 링크를 통해 제출된 소개 명단에 적힌 사람 수('직접 소개 없이 참여' 제외)
  - intro 새 폼(1sxT7l5x…)은 소개자(ref) 링크로 직접 들어온 본인(연락처 기준 고유 인원)을
    초대자의 1차 제출자(t1)로, 그 1차 분이 추천 명단에 적은 사람들을 초대자의 2차(t2·p2)로 센다.
    추천 명단에 적힌 사람은 추천한 본인의 1차(t1·p1)로도 잡힌다(예: 김동후의 16명).
  - 테스트 응답 제외: 소개자 성함·소속·링크를 보내주신 분에 테스트/test/dummy/확인용이 들어간 응답
  - 독립 라인(INDEPENDENT_LINES: 곡경문): 다른 초대자 링크로 들어온 곡경문 제출 1건이 있어도 곡경문을
    그 초대자의 계보(t1)로 연결하지 않는다 → 곡경문 소개 제출들이 다른 라인의 2차(t2)로 합류하지 않는다.
  - 중복 제거: 같은 사람이 같은 명단 줄을 다시 보낸 경우 1명으로 센다.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timedelta, timezone

FORM_ID = "1fXwnWWJf1bTAEFHkAXwj5EnTa5DWFcEuRfpsoXoNW3s"
# intro.html 이 쓰는 새 구글 폼 (2026-12-21~)
INTRO_FORM_ID = "1sxT7l5xY5dhDBF7A6RXS30XuQnxO1C6T4_uyVdjS9gI"
# 2026-12-18 구 11문항 폼. 12-21 15:05 김지순 원장님 1건이 여기로 들어와 2026-12-22부터 함께 집계한다.
OLD_FORM_ID = "169-0INcvfjba9OXfjQ1xXextu4FJ0ZEr6UsA12tD5xQ"

# gog forms get 으로 제목을 보고 다시 찾는다. 찾지 못하면 아래 기본값을 쓴다.
QUESTION_IDS = {
    "owner": "29bf5d20",   # 소개자(파트너) 성함 — 제출자 본인 성함
    "org": "73d5412b",     # 제출자 소속 (병원명 또는 단체)
    "from": "1072b53c",    # 링크를 보내주신 분 성함
    "people": "100dd834",  # 소개해 주실 분들 (한 줄에 한 명)
    "role": "56c8b7ac",    # 제출자 직함
    "phone": "3ccb5529",   # 제출자 휴대전화
}
TITLE_RULES = (
    ("owner", ("소개자",)),
    ("org", ("소속",)),
    ("from", ("링크를보내주신",)),
    ("people", ("소개해주실",)),
    ("role", ("직함",)),
    ("phone", ("휴대전화",)),
)

# 테스트로 잘못 들어온 응답은 집계에서 뺀다 (폼 응답 자체는 남아 있음).
EXCLUDE_RESPONSE_IDS = {
    "ACYDBNgXLfKyDTraz42zIRaPrSUoJT1QM8-SWSnukA4UW9_LSTEfXVWnmJfY-xdTrO_RQeI",  # 2026-12-19 15:08 최춘기(테스트)
    "ACYDBNghJ3LuzUmuxH9__GajS8ztX0BFqiZsLRB1ivpGW92FCzDC1JHWrMppuhuqN5FULyg",  # 2026-12-22 14:09 오상혁 링크로 잘못 들어온 최춘기 제출(테스트/오제출)
    # 2026-12-24 사용자 지시: 오상혁 라인 로얄계열 2명 제외 (각 사람 명단 줄 1건씩, 오상혁 제출)
    "ACYDBNgY_0oZMkmh6nRaRXtQIP7Mu769_CY4p3_6AOhHlFybKSzuennXqvZnKDyKSdxeWt4",  # 2026-12-19 10:12:51Z 한광일 (중랑구 로얄동병)
    "ACYDBNiPG_GDmYhOy9lggP_Xqf7C42glQrHAh2DMyONiI4p6X_QCf5mPr90G6GmjSFXR8Qg",  # 2026-12-19 10:15:19Z 한만길 (마포 로얄동물메디컬센타W)
}

SELF_ONLY = "직접소개없이참여"  # 폼에 들어가는 '소개 없이 본인만 참여' 표시 (공백 제거 후 비교)
# 지명 링크(?c=1~4)로 초대한 원장님들: 아직 한 명도 안 들어와도 본인 화면에 숫자가 뜨게 항상 넣는다.
NAMED = ("최춘기", "오상혁", "곡경문", "강은미")
# 독립 라인: 다른 초대자 링크로 들어온 제출이어도 그 사람을 상위 초대자의 계보(t1)로 연결하지
# 않는다. → 그 라인의 소개 제출들이 다른 라인의 2차(t2)로 합류하지 않는다.
# 2026-12-24 사용자 지시("곡경문 22곳이 최춘기로 합류하면 안 되는데. 곡경문 별개야."):
#   최춘기 연락처 201명 배치에 곡경문 원장 1건(from=최춘기, owner=곡경문)이 들어가면서
#   곡경문 소개병원 22곳이 최춘기 2차로 딸려 올라가던 것을 곡경문 별개 라인으로 원복.
INDEPENDENT_LINES = {"곡경문"}
TEST_WORDS = ("테스트", "test", "dummy", "확인용")

# intro.html 새 폼 필드 (gog forms get 1sxT7l5x... 의 questionId)
INTRO_QUESTION_IDS = {
    "ref": "134e66d1",      # 소개자
    "role": "17e7462a",     # 구분 (동물병원 원장 / 수의사)
    "owner": "72ceab1e",    # 본인 성함
    "org": "18853638",      # 병원명
    "area": "7a0d8f96",     # 지역
    "phone": "4398fe11",    # 연락처
    "people": "697b1d77",   # 함께 추천·참여하는 원장·수의사 명단
}
INTRO_TITLE_RULES = (
    ("ref", ("소개자",)),
    ("role", ("구분",)),
    ("owner", ("성함",)),
    ("org", ("병원명",)),
    ("area", ("지역",)),
    ("phone", ("휴대전화",)),
    ("people", ("추천",)),
)
# 새 폼 초기 실측 테스트 5건 제외 기준 (이 시각 이전 응답 + 테스트 전화번호)
INTRO_TEST_CUTOFF = "2026-12-21T03:20:00Z"
INTRO_TEST_PHONES = {"01020449220", "01022223333", "01011116666"}

# 구 11문항 폼(169-0IN…) questionId
OLD_QUESTION_IDS = {
    "role": "6dab37e5",      # 역할
    "owner": "0b2fb026",     # 이름
    "phone": "7e419278",     # 휴대전화
    "email": "767468fd",     # 이메일
    "org": "3b65291e",       # 병원명
    "area": "080fb1d5",      # 병원 소재지
    "license": "1bd2c826",   # 면허번호
    "from": "19120f91",      # 초대해 주신 원장님·수의사 성함
    "code": "3ff0ac38",      # 추천인 코드
    "question": "38f5aa83",  # 궁금한 점·문의
}
OLD_TITLE_RULES = (
    ("role", ("역할",)),
    ("owner", ("이름",)),
    ("phone", ("휴대전화",)),
    ("email", ("이메일",)),
    ("org", ("병원명",)),
    ("area", ("소재지",)),
    ("license", ("면허번호",)),
    ("from", ("초대해",)),
    ("code", ("추천인",)),
    ("question", ("문의",)),
)

KST = timezone(timedelta(hours=9))


def normalize_name(s):
    """초대자 성함 정규화. 페이지(index.html)의 normName()과 같은 규칙이어야 한다."""
    s = (s or "").strip()
    if not s:
        return ""
    s = s.split("(")[0].strip()               # '최춘기(이지동물의료센터)' -> '최춘기'
    tok = (s.split()[0] if s.split() else s).replace(" ", "")  # '최춘기 원장' -> '최춘기'
    for suf in ("원장님", "원장", "선생님", "수의사", "님"):
        if tok.endswith(suf) and len(tok) > len(suf):
            tok = tok[: -len(suf)]
    return tok


def name_hash(name):
    return hashlib.sha256(name.encode("utf-8")).hexdigest()


# 추천 명단 한 줄에서 직함 토큰은 사람 이름이 아니므로 건너뛴다.
ROLE_TOKENS = {"원장", "원장님", "부원장", "수의사", "선생님", "직원", "대표", "님"}


def line_person_name(line):
    """intro 추천 명단 한 줄에서 사람 이름을 뽑아 normalize_name 한다. 못 뽑으면 ''.

    형식이 제각각이라(예: '원장 / 송경준 / 엘로이동물병원 / …', '서영진원장 에스동물병원 …',
    '권오훈 동행동물병원 …') 첫 토큰이 직함이면 두 번째 토큰을, 아니면 첫 토큰을 이름으로 본다.
    """
    s = " ".join((line or "").split())
    if not s:
        return ""
    parts = [p.strip() for p in s.split("/") if p.strip()]
    if not parts:
        return ""
    first = parts[0].replace(" ", "")
    if first in ROLE_TOKENS:
        cand = parts[1] if len(parts) > 1 else ""
    else:
        cand = parts[0]
    if "/" not in s:
        toks = cand.split()
        cand = toks[0] if toks else cand
    nm = normalize_name(cand)
    if not nm or nm in ROLE_TOKENS or len(nm) > 8:
        return ""
    if not re.fullmatch(r"[가-힣A-Za-z·.]{1,8}", nm):
        return ""
    return nm


def _run_gog(args, timeout=60):
    p = subprocess.run(["gog", "--readonly"] + args, capture_output=True, text=True, timeout=timeout)
    out = p.stdout or ""
    i = out.find("{")
    if p.returncode != 0 or i < 0:
        raise RuntimeError("gog 실패 (exit %s): %s" % (p.returncode, (p.stderr or out).strip()[:300]))
    obj, _ = json.JSONDecoder().raw_decode(out[i:])
    if obj.get("ok") is False:
        raise RuntimeError("gog 오류: %s" % str(obj.get("message"))[:300])
    return obj


def _load_saved(data):
    saved = data.get("saved_to")
    if not saved:
        return None
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for base in ("/workspace", os.path.dirname(here), here):
        path = os.path.join(base, saved)
        if os.path.exists(path):
            try:
                with open(path, encoding="utf-8") as f:
                    obj = json.load(f)
                inner = obj.get("data") if isinstance(obj, dict) else None
                if isinstance(inner, dict) and isinstance(inner.get("responses"), list):
                    return inner
            except Exception:
                return None
    return None


def _digits(s):
    return re.sub(r"\D", "", s or "")


PHONE_RE = re.compile(r"0?\d{2,3}[-.\s]?\d{3,4}[-.\s]?\d{4}")


def primary_phone(s):
    """휴대전화 칸 글에서 대표 번호 하나를 뽑는다(숫자만).

    '010-1234-5678, 032-654-3210'처럼 여러 번호가 적혀 있으면 휴대폰(01[016789])을 먼저,
    없으면 첫 번호를 쓴다. '1099998888'처럼 맨 앞 0이 빠진 10자리는 0을 붙인다.
    """
    found = []
    for m in PHONE_RE.findall(s or ""):
        d = re.sub(r"\D", "", m)
        if len(d) == 10 and d.startswith("10"):
            d = "0" + d
        found.append(d)
    for p in found:
        if re.fullmatch(r"01[016789]\d{7,8}", p):
            return p
    return found[0] if found else ""


def fetch_responses(form_id=FORM_ID):
    responses, page = [], ""
    while True:
        args = ["forms", "responses", "list", form_id, "--json", "--max", "1000"]
        if page:
            args += ["--page", page]
        data = _run_gog(args).get("data") or {}
        # 응답이 많으면 gog가 결과를 파일로 저장하고 목록은 생략한다 → 파일에서 읽는다
        if data.get("saved_to") or not isinstance(data.get("responses"), list):
            data = _load_saved(data) or data
        if not isinstance(data.get("responses"), list):
            raise RuntimeError("응답 목록 필드가 없습니다")
        responses.extend(data.get("responses") or [])
        page = data.get("nextPageToken") or ""
        if not page:
            break
    return responses


def resolve_questions(form_id=FORM_ID, defaults=None, rules=None):
    ids = dict(defaults if defaults is not None else QUESTION_IDS)
    rules = rules or TITLE_RULES
    try:
        form = ((_run_gog(["forms", "get", form_id, "--json"]).get("data") or {}).get("form") or {})
        found = {}
        for it in form.get("items") or []:
            title = (it.get("title") or "").replace(" ", "")
            qid = ((it.get("questionItem") or {}).get("question") or {}).get("questionId")
            if not qid:
                continue
            for key, words in rules:
                if key not in found and any(w in title for w in words):
                    found[key] = qid
        ids.update(found)
    except Exception:
        pass
    return ids


def _answer(resp, qid):
    a = (resp.get("answers") or {}).get(qid)
    if not a:
        return ""
    vals = []
    for t in (a.get("textAnswers") or {}).get("answers") or []:
        v = (t.get("value") or "").strip()
        if v:
            vals.append(v)
    return "\n".join(vals)


def intro_is_test(r, ids):
    """intro 새 폼의 테스트 응답인지 판정한다 (초기 실측 5건·테스트 전화번호·테스트 문구)."""
    name = _answer(r, ids["owner"]).strip()
    org = _answer(r, ids["org"]).strip()
    ref = _answer(r, ids["ref"]).strip()
    blob = " ".join([name, org, ref]).lower()
    if any(w in blob for w in TEST_WORDS):
        return True
    if _digits(_answer(r, ids["phone"])) in INTRO_TEST_PHONES:
        return True
    t = str(r.get("createTime") or r.get("lastSubmittedTime") or "")
    if t and t < INTRO_TEST_CUTOFF:
        return True
    return False


def collect_known_people(entry_responses, ids, intro_responses=None, intro_ids=None):
    """기존 entry·intro 유효 응답에서 이미 집계된 분들의 휴대전화(숫자만)·성함 집합."""
    phones, names = set(), set()
    for r in entry_responses or []:
        if str(r.get("responseId") or "") in EXCLUDE_RESPONSE_IDS:
            continue
        blob = " ".join([_answer(r, ids["owner"]), _answer(r, ids["org"]), _answer(r, ids["from"])]).lower()
        if any(w in blob for w in TEST_WORDS):
            continue
        ph = _digits(_answer(r, ids.get("phone", "")))
        if len(ph) >= 10:
            phones.add(ph)
        nm = normalize_name(_answer(r, ids["owner"]))
        if nm:
            names.add(nm)
    if intro_responses and intro_ids:
        for r in intro_responses:
            if intro_is_test(r, intro_ids):
                continue
            ph = _digits(_answer(r, intro_ids.get("phone", "")))
            if len(ph) >= 10:
                phones.add(ph)
            nm = normalize_name(_answer(r, intro_ids.get("owner", "")))
            if nm:
                names.add(nm)
            for raw_line in _answer(r, intro_ids.get("people", "")).splitlines():
                line = " ".join(raw_line.split())
                if not line or line.replace(" ", "") == SELF_ONLY:
                    continue
                child = line_person_name(line)
                if child:
                    names.add(child)
    return phones, names


def merge_old_responses(old_responses, old_ids, entry_responses, ids, intro_responses=None, intro_ids=None):
    """구 11문항 폼(169-0IN…) 응답을 entry 폼 응답 형식으로 바꿔 합친다.

    · 테스트 응답(성함·소속·초대자에 테스트/test/dummy/확인용)은 뺀다.
    · 이미 entry·intro 응답으로 집계된 분과 휴대전화(숫자만) 또는 성함이 같으면 빼서
      두 번 세지 않는다.
    · 초대자(초대해 주신 원장님·수의사 성함)가 비어 있으면 '닥터펫'으로 본다.
    """
    phones, names = collect_known_people(entry_responses, ids, intro_responses, intro_ids)
    merged = []
    for r in old_responses or []:
        rid = str(r.get("responseId") or "")
        if rid in EXCLUDE_RESPONSE_IDS:
            continue
        owner = _answer(r, old_ids["owner"]).strip()
        org = _answer(r, old_ids["org"]).strip()
        frm = _answer(r, old_ids["from"]).strip()
        blob = " ".join([owner, org, frm]).lower()
        if any(w in blob for w in TEST_WORDS):
            continue
        nm = normalize_name(owner)
        if not nm:
            continue
        ph = _digits(_answer(r, old_ids.get("phone", "")))
        if (len(ph) >= 10 and ph in phones) or nm in names:
            continue
        if len(ph) >= 10:
            phones.add(ph)
        names.add(nm)
        merged.append({
            "responseId": rid,
            "createTime": r.get("createTime"),
            "lastSubmittedTime": r.get("lastSubmittedTime"),
            "answers": {
                ids["owner"]: {"questionId": ids["owner"], "textAnswers": {"answers": [{"value": owner}]}},
                ids["org"]: {"questionId": ids["org"], "textAnswers": {"answers": [{"value": org}] if org else []}},
                ids["from"]: {"questionId": ids["from"], "textAnswers": {"answers": [{"value": frm or "닥터펫"}]}},
                ids["people"]: {"questionId": ids["people"], "textAnswers": {"answers": []}},
            },
        })
    return merged


def aggregate(responses, ids, intro_responses=None, intro_ids=None):
    """초대자별로 1·2·3차 추천 계보를 따라가며 제출자 수와 명단 인원을 센다.

    연담(기존 폼): 응답의 "링크를 보내주신 분"(from) → 제출자(owner).
      t1 = 내 링크로 직접 들어온 제출자
      t2 = 그 t1 사람의 링크로 들어온 제출자
      t3 = 그 t2 사람의 링크로 들어온 제출자
    n = t1+t2+t3 (서로 다른 제출자), people = p1+p2+p3 (소개 명단 줄 수).

    intro 새 폼(2026-12-21~): 소개자(ref) → 본인(owner).
      · 같은 본인(연락처, 없으면 성함)이 다시 제출해도 본인은 1명으로 센다.
        (이름 오타를 고쳐 다시 낸 경우 가장 최근 제출의 성함을 대표 이름으로 쓴다.)
      · ref 링크로 직접 들어온 본인은 초대자의 1차(t1)에 들어간다.
      · 그 본인이 추천 명단에 적은 사람('직접 소개 없이 참여' 제외)은
        추천한 본인의 1차(t1·p1)이자 초대자의 2차(t2·p2)다(계보를 따라 3차까지 이어진다).
      · kept = 기존 폼 유효 응답 수 + (새 폼 고유 본인 수 + 새 폼 명단 줄 수).
    """
    edges = {}          # 초대자 -> set(초대받은 사람: 제출자 또는 intro 추천 명단 사람)

    def add_edge(src, dst):
        """초대자(src) → 초대받은 사람(dst) 계보 연결.

        INDEPENDENT_LINES(곡경문)는 다른 라인의 하위(1·2·3차)로 합류시키지 않는다.
        (제출 줄·제출자 이름 자체는 그대로 집계한다)
        """
        if dst in INDEPENDENT_LINES and src != dst:
            return
        edges.setdefault(src, set()).add(dst)

    phones_by_node = {} # 제출자(정규화 성함) -> set(휴대전화 숫자)  ※ nu 계산용, 파일에 번호는 쓰지 않음
    lines_by = {}       # 기존 폼: 초대자 -> set((제출자, 명단 줄))
    all_submitters = set()  # 폼으로 참여한 서로 다른 제출자 (초대자 무관, 전체 고유 수)
    kept = 0
    rows_by = {}        # 초대자 -> 그 링크로 들어온 제출 줄 수 (중복 포함)
    rows_by_owner = {}  # 제출자 이름 -> 그 이름으로 들어온 제출 줄 수 (지명 링크 ?c=번호)
    lines_owner = {}    # 제출자 이름 -> set(명단 줄) (지명 원장님 본인 화면에 뜰 명들)
    for r in responses:
        if str(r.get("responseId") or "") in EXCLUDE_RESPONSE_IDS:
            continue
        owner = _answer(r, ids["owner"]).strip()
        org = _answer(r, ids["org"]).strip()
        frm = _answer(r, ids["from"]).strip()
        ppl = _answer(r, ids["people"]).strip()

        blob = " ".join([owner, org, frm]).lower()
        if any(w in blob for w in TEST_WORDS):
            continue

        fn = normalize_name(frm)
        on = normalize_name(owner)
        if on:
            all_submitters.add(on)
        if not fn or not on:
            continue
        kept += 1
        rows_by[fn] = rows_by.get(fn, 0) + 1
        add_edge(fn, on)
        ph = primary_phone(_answer(r, ids.get("phone", "")))
        if len(ph) >= 10:
            phones_by_node.setdefault(on, set()).add(ph)

        rows_by_owner[on] = rows_by_owner.get(on, 0) + 1

        line = " ".join(ppl.split())
        if line and line.replace(" ", "") != SELF_ONLY:
            lines_by.setdefault(fn, set()).add((on, line))
            lines_owner.setdefault(on, set()).add(line)

    intro_kept = 0
    reco_nodes = set()      # intro 추천 명단에 적혀 계보 노드가 된 사람들
    if intro_responses and intro_ids:
        items = []              # 테스트 아닌 intro 응답을 시간순으로 다룰 준비
        for r in intro_responses:
            if intro_is_test(r, intro_ids):
                continue
            owner = _answer(r, intro_ids["owner"]).strip()
            phone = _digits(_answer(r, intro_ids["phone"]))
            if len(phone) == 10 and phone.startswith("10"):
                phone = "0" + phone
            ref = _answer(r, intro_ids["ref"]).strip()
            ppl = _answer(r, intro_ids["people"]).strip()
            on = normalize_name(owner)
            if not on and not phone:
                continue
            fn = normalize_name(ref) or "닥터펫"
            person_key = ("tel:" + phone) if len(phone) >= 10 else ("name:" + on)
            lines = []
            for raw_line in ppl.splitlines():
                line = " ".join(raw_line.split())
                if not line:
                    continue
                if line.replace(" ", "") == SELF_ONLY:
                    continue
                lines.append(line)
            items.append({
                "fn": fn, "on": on, "person_key": person_key, "phone": phone, "lines": lines,
                "t": str(r.get("createTime") or r.get("lastSubmittedTime") or ""),
            })
        # 같은 사람(연락처)이 이름을 잘못 적어 다시 제출한 경우 가장 최근 제출의 성함을 대표 이름으로 쓴다.
        canon = {}
        for it in sorted(items, key=lambda x: x["t"]):
            if it["on"]:
                canon[it["person_key"]] = it["on"]
        intro_people = set()    # 본인 1명 키: 연락처(있으면) 또는 성함 — 이름 오타 정정 재제출도 같은 본인으로 센다
        intro_lines = 0         # 추천 명단 줄 수 합
        for it in items:
            fn = it["fn"]
            pkey = it["person_key"]
            name = canon.get(pkey) or pkey
            intro_people.add(pkey)
            if len(it.get("phone") or "") >= 10:
                phones_by_node.setdefault(name, set()).add(it["phone"])
            if it["on"]:
                all_submitters.add(name)
            # ref 링크로 직접 들어온 본인 → 초대자의 1차
            add_edge(fn, name)
            rows_by[fn] = rows_by.get(fn, 0) + 1
            rows_by_owner[name] = rows_by_owner.get(name, 0) + 1
            # 그 본인이 추천 명단에 적은 사람 → 본인의 1차이자 초대자의 2차
            for line in it["lines"]:
                intro_lines += 1
                child = line_person_name(line) or ("line:" + line)
                reco_nodes.add(child)
                add_edge(name, child)
        intro_kept = len(intro_people) + intro_lines
        kept += intro_kept

    counts = {}
    for nm in NAMED:
        counts[name_hash(nm)] = {"rows": 0, "n": 0, "nu": 0, "people": 0, "t1": 0, "t2": 0, "t3": 0, "p1": 0, "p2": 0, "p3": 0}
    for root in sorted(set(edges) | set(lines_by) | set(lines_owner) | set(rows_by_owner)):
        t1 = set(edges.get(root, ())) - {root}
        t2 = set()
        for a in t1:
            t2 |= edges.get(a, set())
        t2 -= ({root} | t1)
        t3 = set()
        for a in t2:
            t3 |= edges.get(a, set())
        t3 -= ({root} | t1 | t2)
        # 지명 링크(?c=번호)로 들어와 그 이름으로 제출된 줄과 명단은 그 원장님 것도 함께 센다
        # → 원장님이 본인 링크 화면에서 자기 숫자를 볼 수 있게.
        o_lines = len(lines_owner.get(root, ()))
        # intro 추천 명단 사람은 계보 단계(1·2·3차)의 명단 인원으로 센다.
        p1 = len(lines_by.get(root, ())) + o_lines + len(t1 & reco_nodes)
        p2 = sum(len(lines_by.get(a, ())) for a in t1) + len(t2 & reco_nodes)
        p3 = sum(len(lines_by.get(a, ())) for a in t2) + len(t3 & reco_nodes)
        n1 = len(t1) + o_lines
        # nu = 같은 라인(t1·t2·t3 + 이 초대자가 명단에 직접 적은 사람(o_lines)) 인원을
        # 휴대전화 번호 기준으로 중복 제거한 고유 인원.
        # 번호가 없는 사람은 성함으로 1명씩 센다. (번호 자체는 파일에 쓰지 않는다)
        o_nodes = set()
        for raw_line in lines_owner.get(root, ()):
            o_nodes.add(line_person_name(raw_line) or ("line:" + raw_line))
        line_phones, line_no_phone = set(), 0
        for nd in (t1 | t2 | t3 | o_nodes):
            ps = phones_by_node.get(nd)
            if ps:
                line_phones |= ps
            else:
                line_no_phone += 1
        nu = len(line_phones) + line_no_phone
        counts[name_hash(root)] = {
            "rows": rows_by.get(root, 0) + rows_by_owner.get(root, 0),
            "n": n1 + len(t2) + len(t3),
            "nu": nu,
            "people": p1 + p2 + p3,
            "t1": n1, "t2": len(t2), "t3": len(t3),
            "p1": p1, "p2": p2, "p3": p3,
        }
    return counts, kept, len(all_submitters), intro_kept


def response_sig(pairs):
    """(form_id, response) 목록의 응답 ID 기준선 sig. check.sh 와 같은 규칙(formId:responseId)."""
    ids = sorted("%s:%s" % (fid, (r.get("responseId") or r.get("lastSubmittedTime") or "") if isinstance(r, dict) else r)
                 for fid, r in pairs)
    return hashlib.sha256("\n".join(ids).encode("utf-8")).hexdigest()[:16]


def main():
    ap = argparse.ArgumentParser(description="drpet-entry 링크별 참여 수 집계")
    ap.add_argument("--fixture", help="테스트용 응답 JSON 파일 (gog 조회 대신 사용)")
    ap.add_argument("--out", default="counts.json", help="출력 파일 (기본 counts.json)")
    ap.add_argument("--state", help="성공 시 응답 기준선(state/seen.json)도 여기에 갱신")
    ap.add_argument("--updated", help="updated 시각 강제 지정 (테스트용)")
    args = ap.parse_args()

    try:
        intro_responses, intro_ids = [], None
        if args.fixture:
            with open(args.fixture, encoding="utf-8") as f:
                raw = json.load(f)
            responses = raw.get("responses") if isinstance(raw, dict) else raw
            if not isinstance(responses, list):
                raise RuntimeError("fixture에 응답 배열이 없습니다")
            ids = dict(QUESTION_IDS)
            sig_pairs = [(FORM_ID, r) for r in responses]
        else:
            responses = fetch_responses(FORM_ID)
            ids = resolve_questions()
            intro_responses = fetch_responses(INTRO_FORM_ID)
            intro_ids = resolve_questions(INTRO_FORM_ID, INTRO_QUESTION_IDS, INTRO_TITLE_RULES)
            old_responses = fetch_responses(OLD_FORM_ID)
            old_ids = resolve_questions(OLD_FORM_ID, OLD_QUESTION_IDS, OLD_TITLE_RULES)
            # 기준선(sig)은 테스트 제외 전, 세 폼의 전체 응답 ID로 만든다 (check.sh와 같은 규칙).
            sig_pairs = ([(FORM_ID, r) for r in responses]
                         + [(INTRO_FORM_ID, r) for r in intro_responses]
                         + [(OLD_FORM_ID, r) for r in old_responses])
            # 테스트로 잘못 들어간 응답은 tools/excluded_responses.txt의 응답 ID로 뺀다.
            exfile = os.path.join(os.path.dirname(os.path.abspath(__file__)), "excluded_responses.txt")
            if os.path.exists(exfile):
                with open(exfile, encoding="utf-8") as f:
                    excl = {ln.split("#")[0].strip() for ln in f if ln.strip() and not ln.startswith("#")}
                    excl = {e for e in excl if e}
                responses = [r for r in responses if str(r.get("responseId") or "") not in excl]
            # 구 11문항 폼 응답은 entry 응답 형식으로 바꿔 합치되 기존 참여자와 중복은 뺀다.
            responses = responses + merge_old_responses(
                old_responses, old_ids, responses, ids, intro_responses, intro_ids)
        counts, kept, total, intro_kept = aggregate(responses, ids, intro_responses, intro_ids)
    except Exception as e:
        print("집계 실패: %r" % (e,), file=sys.stderr)
        return 1

    now = args.updated or datetime.now(KST).isoformat(timespec="seconds")
    if not args.updated:
        # 집계 수치가 그대로면 updated만 바뀌어 쓸데없는 커밋이 생기지 않게 기존 값을 유지한다.
        try:
            with open(args.out, encoding="utf-8") as f:
                prev = json.load(f)
            if (prev.get("counts") == counts and prev.get("total") == total
                    and prev.get("rows") == kept and prev.get("updated")):
                now = prev["updated"]
        except Exception:
            pass
    out = {"updated": now, "total": total, "kept": kept, "counts": counts, "rows": kept}
    tmp = args.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    os.replace(tmp, args.out)

    sig = response_sig(sig_pairs)
    if args.state:
        st_tmp = args.state + ".tmp"
        with open(st_tmp, "w", encoding="utf-8") as f:
            json.dump({"sig": sig, "count": len(sig_pairs), "at": now}, f, ensure_ascii=False)
            f.write("\n")
        os.replace(st_tmp, args.state)

    print(json.dumps({
        "ok": True, "responses": len(sig_pairs), "kept": kept, "intro_kept": intro_kept,
        "total": total, "inviters": len(counts), "sig": sig, "updated": now,
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
