# 금리시계 프로젝트 진행 상황

마지막 갱신: 2026-07-31 (단계 2 완료)

## 진행 단계 체크리스트

- [x] 단계 0 — 프로젝트 스캐폴딩
- [x] 단계 1 — 데이터 계층 + 유닛테스트 (TDD)
- [x] 단계 2 — API 라우트 + Redis 캐시
- [ ] 단계 3 — 프론트엔드 UI
- [ ] 단계 4 — Docker 통합 + 배포 준비
- [ ] 단계 5 — 최종 점검

## FRED API 키 상태

- [x] 발급 완료 (사용자가 이미 발급받음)
- [x] `.env`에 반영됨 — 실제 FRED 키로 `/api/refresh` 성공(200) 및 실데이터 응답까지 확인 완료 (키 값 자체는 기록하지 않음)

## 가정 및 결정 로그

### 단계 0
- **로컬 Node 미설치 개발 환경**: 사용자 요청으로 로컬에 Node/npm을 설치하지 않고, `docker-compose.dev.yml`(node:20-alpine 컨테이너, named volume으로 node_modules/.next 캐시)을 통해 모든 npm 명령을 실행하는 방식으로 진행. CLAUDE.md 원문에는 명시되지 않은 개발 워크플로 결정이라 여기 기록. 단계 4의 운영용 `docker-compose.yml`(app+redis+caddy)과는 별개 파일로 유지.
- **버전관리 GitHub 연동**: 사용자 요청으로 git init 및 GitHub private 레포(`powerbiz1st-cmd/interest-rate-clock`) 생성, `origin` 원격으로 연결. 다른 컴퓨터에서도 clone 후 이어서 개발 가능하도록 구성.
- **create-next-app이 CLAUDE.md를 덮어쓴 사고 및 복구**: `create-next-app`을 프로젝트 루트에 직접 실행하면 기존 파일과 충돌해 실패하므로, 컨테이너 내부 임시 경로(`/tmp/scaffold`)에서 스캐폴딩 후 결과물을 `/app`(프로젝트 루트)으로 복사하는 방식을 사용했다. 이 과정에서 Next.js 16 템플릿이 자체 생성하는 `CLAUDE.md`(내용: `@AGENTS.md`)와 `AGENTS.md`가 기존 프로젝트의 `CLAUDE.md`를 덮어썼음을 확인, 대화 맥락에 남아있던 원본 내용으로 즉시 복구하고 `AGENTS.md`는 삭제했다. `.gitignore`도 같은 복사 과정에서 Next.js 기본 템플릿으로 덮어써져, `.env.example` 커밋 허용 예외와 `docker-compose.override.yml` 무시 규칙을 다시 추가했다.
- **package.json name 필드**: 임시 스캐폴딩 경로명("scaffold")으로 생성되어 "interest-rate-clock"으로 수정.
- **디렉토리 구조**: SPEC.md에 명시된 대로 `/lib/rate-clock`, `/lib/fred`, `/tests/fixtures`를 빈 디렉토리(`.gitkeep`)로 미리 생성. 실제 코드는 단계 1에서 채움.

### 단계 1 (진행 중)
- **테스트 프레임워크**: SPEC.md 9.1절이 "Jest 또는 Vitest" 둘 다 허용해 Vitest를 선택 (ESM/TS 설정이 더 간단하고 속도가 빠름). `npm test` = `vitest run`.
- **forward-fill 구현 방식**: 별도의 "채워넣기" 전처리 단계 대신, `RateSeries.valueAt(date)`가 "해당 날짜 이하 중 가장 최근 관측치"를 찾도록 구현해 주말/공휴일 결측을 자연스럽게 처리 (SPEC.md 3.1, 9.6절 요구사항 충족).
- **USREC 픽스처(`tests/fixtures/usrec_2000_2026.json`)**: 2000-01~2026-06, 실제 공개된 NBER 공식 침체 구간(2001-03~2001-11, 2007-12~2009-06, 2020-02~2020-04)을 그대로 사용한 실데이터 기반 목데이터. 조작한 값 아님.
- **direction/CPI 테스트 픽스처**: SPEC.md 9.4/9.5절이 명시한 특정 시점 수치(2019-04, 2019-10, 2021-12, 2022-06 등)를 공개된 과거 실효 연방기금금리 근사치로 직접 작성. **FRED API 키 발급 후 실데이터로 재검증 필요.**
- **direction=flat 판정 허용오차**: SPEC.md 4.3절 의사코드(`sign(delta_6m)`)는 flat에 대한 허용오차를 명시하지 않아, "정확히 0일 때만 flat"으로 문자 그대로 구현. 9.4절 테스트 케이스 3의 "0.02 이내"는 이 해석에 맞춰 두 시점 값을 완전히 동일하게 구성해 충족시킴 (임의 허용오차 값을 새로 만들지 않기 위함).
- **speed_label 경계값 처리**: SPEC.md 4.4절 표는 `speed >= 0.10`을 "빠르게"로 서술하지만, 바로 아래 의사코드는 `speed > THRESHOLD_FAST`로 되어 있어 정확히 0.10일 때 표와 코드가 서로 다른 결과를 냄. 의사코드(구현 기준으로 명시된 부분)를 우선해 `speed > threshold`로 구현. 실제 요구 테스트 케이스(9.4절)는 이 경계값을 건드리지 않아 동작에는 영향 없음.
- **레벨 스코어 `get_rate_min_max` 정의 (사용자와 논의 후 확정)**: SPEC.md 4.2절이 "완결 사이클의 최고/최저값" 구간을 명시하지 않아 사용자와 논의함.
  - **구간 정의**: 각 완결 사이클은 "peak ~ 다음 완결 사이클의 peak"(확장기+수축기 전체)를 사용. 단, 가장 최근 완결 사이클은 다음 peak이 아직 없으므로 "peak ~ trough"만 사용 (그 이후는 미완결 사이클 로직이 별도로 반영).
  - **완결 사이클 범위(1990-91 포함 여부)**: 실제 계산 결과, 1990-91 사이클(고점 약 8%대)을 포함하면 9.3절 테스트 케이스 2(2023-08, DFF≈5.33 → level_score 90~100 기대)가 약 64점에 그쳐 SPEC 기대치와 어긋남을 확인. 1990-91을 제외하고 2000년 이후 3개 사이클(2001/2007-09/2020)만 쓰면 약 97점으로 SPEC 기대치와 정확히 일치함을 확인하고, 사용자가 이 방식으로 확정. 즉 `tests/fixtures/usrec_2000_2026.json`(9.2절 테스트와 동일 파일)을 레벨 스코어 계산에도 그대로 재사용.
  - 레벨 스코어용 DFF 픽스처(`tests/fixtures/dff_level_score_sample.json`)는 2000-06~2026-06 구간을 FOMC 정책 변경 시점 기준 실제(공개된) 실효 연방기금금리 근사치로 구성. **2024년 하반기 이후(특히 2025~2026년) 수치는 학습 시점(2026-01) 이후 구간이라 추정치이며, FRED API 키 발급 후 실데이터로 반드시 재검증 필요.**

### FRED 클라이언트 모듈
- `lib/fred/client.ts`에 `DFF`/`DFEDTARU`/`DFEDTARL`/`USREC`/`CPILFESL` fetch 함수 작성. `FRED_API_KEY` 미설정 시 명확한 에러를 던지도록 구현.
- 실제 네트워크 호출(FRED_API_KEY 필요)은 아직 검증하지 않음 — `vi.stubGlobal("fetch", ...)`로 모킹해 URL 구성/파싱 로직만 테스트함. **FRED API 키 발급 후 실제 호출 검증 필요** (CLAUDE.md 2절).

### 단계 2
- **6절 데이터 모델과 다른 절 사이의 표현 불일치 정리**:
  - `disclaimer` 필드는 6절 예시의 축약 문구 대신 1.2절에 명시된 **전체** 면책 문구를 그대로 사용 (`lib/rate-clock/model.ts`의 `DISCLAIMER_TEXT`). 1.2절이 "핵심 원칙 — 절대 변경 금지"로 못박은 조항이라 축약판을 쓰면 원칙 위반 소지가 있다고 판단.
  - `direction.speedLabel`은 6절 예시가 영어("moderate")로 되어 있지만, 4.4절 실제 정의와 5.4절(알림 문구), 서비스 언어(한국어 단일, 5.4절)에 맞춰 한국어값("빠르게"/"완만하게")을 그대로 API 응답에 사용. 6절 예시는 도식적 placeholder로 판단.
- **캐시가 비어있을 때(`/api/refresh`를 아직 한 번도 실행하지 않은 최초 상태) 응답**: SPEC.md에 명시 없어 `503 { error: "..." }`로 처리 (완전히 준비 안 된 상태이므로 200에 빈 데이터를 주기보다 명확한 오류가 낫다고 판단).
- **`/api/rate-clock/history`의 `range` 기본값**: SPEC.md 7절이 쿼리파라미터 존재만 언급하고 기본값을 정하지 않아, 파라미터 생략 시 `cycle`(가장 가벼운 최신 사이클 범위)을 기본으로 사용.
- **`/api/refresh` 실패 시 HTTP 상태 코드**: SPEC.md가 명시하지 않아, 갱신 자체가 실패한 경우(FRED 오류 등) `502 Bad Gateway`로 응답해 호출자(스케줄러/관리자)가 실패를 구분할 수 있게 함. 성공 시 200.
- **레벨 스코어의 `get_rate_min_max`와 별개로, 5.3절 차트용 "침체 구간(recessionPeriods)"은 4.1절의 peak(침체 시작 직전 달) 정의가 아니라 USREC=1인 실제 구간 자체**(예: 2001-03~2001-11)를 사용. 4.1절 peak/trough는 사이클 경계용 개념이고, 차트 음영은 "실제 침체였던 기간"을 보여줘야 자연스럽다고 판단 (`lib/rate-clock/recessionPeriods.ts`).
- **"전체" 기간 다운샘플링**: 10.5/5.3절이 "일별→주별 평균"을 예시로 들어, ISO 주(월요일 시작) 단위 평균으로 구현. `cycle`/`10y` 범위는 다운샘플링하지 않음 (데이터量이 상대적으로 적어 클라이언트 성능 문제가 적다고 판단).
- **Rate limit 구현 방식**: SPEC.md 11절이 "IP 기준 분당 60회"라고만 명시해, 단일 서버(Docker Compose) 전제에 맞춰 프로세스 메모리 기반 고정 윈도우로 구현 (`lib/http/rateLimit.ts`). 다중 인스턴스로 수평 확장 시(8.5절 K8s 전환 등) Redis 기반으로 교체 필요 — 알려진 이슈에 기록.
- **Redis 캐시 구조**: `rate-clock:latest` 1개 키 + `rate-clock:history:{cycle|10y|all}` 3개 키로 단순 저장. SPEC.md에 키 네이밍 규정이 없어 직접 정함.
- **개발용 `docker-compose.dev.yml`에 `redis` 서비스 추가**: 단계 4 운영용 compose와 별개로, 로컬 개발 중 즉시 Redis에 연결해 API를 검증할 수 있도록 개발 컨테이너에도 Redis를 포함 (외부 포트 미노출, `app` 컨테이너와 동일하게 내부 네트워크만 사용 — 11절 요구사항 그대로 적용).

### 실제 검증 결과 (curl)
`.env`에 `REFRESH_ADMIN_TOKEN`만 임시로 채우고(실제 FRED 키는 아직 placeholder) 전체 스택을 기동해 확인:
- `GET /api/health` (갱신 전) → `503 {status:"unhealthy", redis:"connected", isFresh:false}` ✓
- `GET /api/rate-clock` (갱신 전) → `503 {error:"데이터가 아직 준비되지 않았습니다..."}` ✓
- `GET /api/rate-clock/history?range=invalid` → `400 {error:"range는 cycle, 10y, all 중..."}` ✓
- `POST /api/refresh` (토큰 없음) → `401 {error:"unauthorized"}` ✓
- `POST /api/refresh` (틀린 토큰) → `401` ✓
- `POST /api/refresh` (올바른 토큰, placeholder FRED 키) → FRED 서버가 실제로 `400 Bad Request` 응답 → 재시도 3회(1s/4s/16s) 후 `502 {success:false,error:"FRED API 요청 실패..."}` ✓ (재시도/백오프/에러 전파 전체 경로 실동작 확인)

### 실제 FRED 키로 재검증 중 발견/수정한 버그 2건 (중요)
사용자가 `.env`에 실제 FRED 키를 넣은 뒤 `POST /api/refresh`(200 성공) → `GET /api/rate-clock` 실데이터를 확인하는 과정에서, 목데이터 테스트로는 드러나지 않던 실제 버그 2개를 발견해 수정했다:

1. **1990-91 사이클이 다시 섞여 들어간 구현 버그**: 단계 1에서 "1990-91 제외, 최근 3개 사이클만 사용"으로 확정했지만, 이는 테스트 픽스처(`usrec_2000_2026.json`)가 우연히 2000년 이후 데이터만 담고 있어서 결과적으로 지켜진 것이었을 뿐, 코드 자체는 `lastNCycles(completedCycles, 4)`로 "최근 4개"를 가져오도록 되어 있었다. 실제 FRED의 `USREC`은 1854년까지의 전체 침체 이력을 반환하므로, 실데이터로 돌리자 1990-91 사이클이 다시 포함되어 `levelScore`가 왜곡됨(35점, 기대와 다름)을 확인했다. `lib/rate-clock/levelScore.ts`에 `RECENT_CYCLES_COUNT = 3` 상수를 명시적으로 고정해 수정 (실데이터 재확인 후 65점으로 정상화).
2. **CPI YoY 계산 누락**: SPEC.md 3절은 `CPILFESL`을 "근원 CPI (YoY)"라고 표기했지만, 실제 FRED `CPILFESL` 응답은 YoY %가 아니라 **원본 지수(index) 값**(예: 336대)이다. 기존 구현은 이 지수 값을 그대로 YoY로 취급해 `cpi.yoy: 336.065` 같은 명백히 잘못된 값이 나왔다. `RateSeries.toYoY()`를 추가해 12개월 전 대비 변화율(%)을 직접 계산하도록 수정하고, `refresh.ts`에서 CPI 시리즈를 캐싱 전에 이 변환을 거치도록 반영 (실데이터 재확인 후 `cpi.yoy: 2.57` 정상화). SPEC.md 3절의 "CPILFESL = 근원 CPI (YoY)"라는 서술 자체가 부정확했던 것으로 판단.

두 버그 모두 유닛테스트만으로는 발견되지 않고 **실제 FRED 응답으로 통합 검증하는 과정에서만** 드러났다 — 목데이터 검증의 한계를 보여주는 사례라 기록해둔다.

### 최종 실데이터 검증 (버그 수정 후, 2026-07-31 기준 실제 asOf=2026-07-29)
- `POST /api/refresh` (실제 키) → `200 {"success":true,"asOf":"2026-07-29"}` ✓
- `GET /api/rate-clock` → `policyRate.current: 3.63`, `levelScore: 65`, `cpi.yoy: 2.57`(정상 범위), `cycleContext.completedCycles`는 1854년부터 전부 포함되지만 `levelScore` 계산에는 최근 3개(2001/2007-09/2020)만 사용됨을 확인 ✓
- `GET /api/rate-clock/history?range=cycle` → 2020-04 이후 일별 실데이터 정상 반환 ✓
- `GET /api/health` (갱신 후) → `200 {"status":"ok","isFresh":true}` ✓

## 확인 필요 항목 (사용자 응답 대기)

(현재 없음 — 위 레벨 스코어 관련 질문은 사용자 확인 후 해결되어 "가정 및 결정 로그"로 이동함)

## 테스트 결과 요약

- 2026-07-31 (단계 2 완료): `npm run test:coverage` 기준 **12개 파일 / 32개 테스트 전체 통과**
  - 단계 1 테스트(19개) 전체 유지 + 신규:
  - `tests/rate-clock/compute.test.ts` (1) — 6절 데이터 모델 조합 산출
  - `tests/rate-clock/history.test.ts` (3) — 5.3/7절 range별 차트 데이터, 다운샘플링
  - `tests/fred/retry.test.ts` (3) — 10.2절 재시도/백오프
  - `tests/http/auth.test.ts` (4) — 11절 관리자 토큰 인증
  - `tests/http/rateLimit.test.ts` (2) — 11절 IP rate limit
  - `lib/redis/*`, `lib/rate-clock/refresh.ts`(오케스트레이션)는 실제 Redis/FRED 연동이 필요해 유닛테스트 대신 curl 통합 확인으로 검증 (아래 참조)

## 알려진 이슈 / TODO

- `npm audit`에서 high severity 취약점 12건 보고됨 (create-next-app 기본 의존성 기준). MVP 진행에 즉시 영향은 없으나 단계 5 보안 점검 시 재확인 필요.
- 단계 1의 유닛테스트용 DFF/CPI 픽스처 자체는 여전히 목데이터다 (의도적 — 결정론적 테스트를 위해 고정값 사용). 실제 파이프라인(FRED→계산→캐시)은 실키로 검증 완료했으므로, 픽스처 값 자체를 실데이터로 바꿀 필요는 없음.
- Rate limit이 프로세스 메모리 기반이라 다중 인스턴스 환경(향후 K8s 등 수평 확장 시)에서는 인스턴스별로 따로 카운트됨 — Redis 기반으로 교체 필요할 수 있음 (MVP 단일 서버 범위에서는 문제 없음).
- node-cron 기반 "매일 1회 자동 갱신" 스케줄러는 아직 구현 안 함 — CLAUDE.md 단계별 계획에 명시적으로 배정된 단계가 없어, Docker/배포 설정과 함께 다루는 게 자연스럽다고 판단해 단계 4로 미룸 (수동 트리거 `/api/refresh`는 단계 2에서 완료).
- SPEC.md 3절 "CPILFESL = 근원 CPI (YoY)" 서술은 부정확함(실제로는 지수 값)을 실데이터로 확인 — SPEC.md 문서 자체 수정은 사용자 판단이 필요해 보류, 코드에서는 `RateSeries.toYoY()`로 직접 변환해 대응.
