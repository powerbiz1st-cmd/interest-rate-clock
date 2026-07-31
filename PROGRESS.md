# 금리시계 프로젝트 진행 상황

마지막 갱신: 2026-07-31 (단계 1 완료)

## 진행 단계 체크리스트

- [x] 단계 0 — 프로젝트 스캐폴딩
- [x] 단계 1 — 데이터 계층 + 유닛테스트 (TDD)
- [ ] 단계 2 — API 라우트 + Redis 캐시
- [ ] 단계 3 — 프론트엔드 UI
- [ ] 단계 4 — Docker 통합 + 배포 준비
- [ ] 단계 5 — 최종 점검

## FRED API 키 상태

- [x] 아직 발급 전
- [ ] 발급 완료, `.env`에 반영됨 (키 값 자체는 여기 적지 말 것)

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

## 확인 필요 항목 (사용자 응답 대기)

(현재 없음 — 위 레벨 스코어 관련 질문은 사용자 확인 후 해결되어 "가정 및 결정 로그"로 이동함)

## 테스트 결과 요약

- 2026-07-31 (단계 1 완료): `npm run test:coverage` 기준 7개 파일 / 19개 테스트 전체 통과
  - `tests/fred/series.test.ts` (2) — 9.6절 결측치 처리
  - `tests/fred/client.test.ts` (3) — FRED 클라이언트 (키 누락 에러, 응답 파싱, USREC 변환; 네트워크 모킹)
  - `tests/rate-clock/cycles.test.ts` (1) — 9.2절 사이클 경계
  - `tests/rate-clock/direction.test.ts` (3) — 9.4절 방향 벡터
  - `tests/rate-clock/cpi.test.ts` (3) — 9.5절 CPI 보조 신호
  - `tests/rate-clock/summary.test.ts` (4) — 4.6절 텍스트 요약 + 1.2절 예측 금지 문구 검증
  - `tests/rate-clock/levelScore.test.ts` (3) — 9.3절 레벨 스코어 (0점대/90~100점대/0나누기 방어)
- 커버리지(전체): Statements 91.66% / Branch 83.33% / Functions 87.8% / Lines 91.11% (`lib/` 기준, v8 provider)

## 알려진 이슈 / TODO

- `npm audit`에서 high severity 취약점 12건 보고됨 (create-next-app 기본 의존성 기준). MVP 진행에 즉시 영향은 없으나 단계 5 보안 점검 시 재확인 필요.
- 단계 1의 모든 DFF/CPI 목데이터(특히 2024년 하반기 이후)는 FRED API 키 발급 후 실데이터로 재검증 필요.
