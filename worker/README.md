# drpet-entry 접수 확인 Worker

entry.drpet.kr 페이지가 보낸 접수 1건을 받아, 구글 폼 `formResponse`로 **서버에서 대신 POST**하고
구글의 실제 HTTP 결과를 JSON으로 돌려주는 Cloudflare Worker입니다.
브라우저의 `fetch(no-cors)`나 숨은 iframe으로는 알 수 없던 "정말 접수됐는지"를 이 Worker를 붙이면 정확히 알 수 있습니다.

- 지금 상태: **코드만 준비됨. 배포하지 않음.**
- `index.html`의 `const SUBMIT_ENDPOINT = "";` 가 비어 있는 동안 사이트는 기존 숨은 iframe 방식으로 동작합니다.
- Worker 주소를 넣는 순간부터 페이지만 Worker(`POST .../submit`)를 사용하고, 실패하면 localStorage 보관·자동 재전송은 그대로 동작합니다.

## 파일

| 파일 | 설명 |
|---|---|
| `index.js` | Worker 본체 (ES 모듈). `POST /submit` |
| `wrangler.toml` | 배포 설정 (이름 `drpet-entry-submit`, 변수 `ALLOWED_ORIGINS`) |

## API

```
POST /submit
Content-Type: application/json
{ "key": "<페이지가 만든 고유 키>", "fields": { "entry.700407072": "홍길동", "entry.1943355691": "사랑동물병원", "entry.269342772": "김철수 원장 / 사랑동물병원 / 경기 광명 / 010-1234-5678", ... } }
```

응답 (CORS: `Access-Control-Allow-Origin`은 허용 출처만)

- `200 { "ok": true,  "status": 200, "key": "..." }` — 구글 폼이 2xx/3xx로 응답
- `502 { "ok": false, "status": 500, "key": "..." }` — 구글 쪽이 4xx/5xx 또는 요청 실패
- `400 { "ok": false, "error": "invalid_fields" }` — 필수 항목(`owner`, `org`, `people`) 누락 등
- `403 { "ok": false, "error": "origin_not_allowed" }` — 허용되지 않은 출처

구글 폼 항목 ID(`ENTRY`)는 `index.html`의 `ENTRY`와 같아야 합니다.

## 배포 방법 (wrangler)

Cloudflare 계정(무료 플랜으로 충분)과 Workers 편집 권한이 필요합니다.

```bash
# 1) 로그인 (브라우저 OAuth) — 또는 환경변수로 토큰 지정
npx wrangler login
#    또는: export CLOUDFLARE_API_TOKEN="<Workers Scripts Edit 권한 토큰>"
#          export CLOUDFLARE_ACCOUNT_ID="<계정 ID>"

# 2) 로컬에서 먼저 확인 (구글 폼으로 실제 전송하므로 실데이터 아님을 확인하고 테스트)
cd worker
npx wrangler dev
#   예: curl -s http://127.0.0.1:8787/submit \
#     -H 'Origin: https://entry.drpet.kr' -H 'Content-Type: application/json' \
#     -d '{"key":"test-1","fields":{"entry.700407072":"테스트","entry.1943355691":"테스트병원","entry.269342772":"테스트 원장"}}'

# 3) 배포
npx wrangler deploy
#   → https://drpet-entry-submit.<계정>.workers.dev  (이 주소가 출력됨)

# 4) 페이지에 스위치 켜기
#   index.html의 아래 줄을
#     const SUBMIT_ENDPOINT = "";
#   출력된 주소 + /submit 으로 바꿔 커밋·푸시
#     const SUBMIT_ENDPOINT = "https://drpet-entry-submit.<계정>.workers.dev/submit";
```

배포 후 확인:

```bash
curl -i -X OPTIONS https://drpet-entry-submit.<계정>.workers.dev/submit \
  -H 'Origin: https://entry.drpet.kr' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: Content-Type'
# → 204, Access-Control-Allow-Origin: https://entry.drpet.kr
```

## 필요한 것

- Cloudflare 계정 ID (`CLOUDFLARE_ACCOUNT_ID`)
- Cloudflare API 토큰 — 권한: **Workers Scripts: Edit** (`CLOUDFLARE_API_TOKEN`)
- 선택: 커스텀 도메인(예: `entry-submit.drpet.kr`) 라우트를 붙이려면 Cloudflare DNS에 도메인이 올라가 있어야 함

## 주의

- 배포 후에도 라이브 페이지에서 **실제 접수 테스트 제출을 하지 말 것** — 구글 시트 실명단이 오염됩니다. 검증은 `wrangler dev`나 로컬 모의 테스트로만 하세요.
- `wrangler.toml`의 `ALLOWED_ORIGINS`를 바꾸면 응답을 읽을 수 있는 출처가 바뀝니다. 새 도메인에서 페이지를 열게 되면 추가해야 합니다.
- 무료 플랜: 하루 100,000 요청까지. 접수 1건 = Worker 요청 1건 + (JSON이면) preflight 1건.
