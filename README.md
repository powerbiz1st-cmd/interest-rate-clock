# 금리시계 (Interest Rate Clock)

코스톨라니의 달걀이론을 바탕으로 **미국 연준**과 **한국은행** 정책금리가 경기 사이클의 어디쯤 있는지를 시계판 위의 위치와 궤적으로 보여주는 서비스.

- 사이트: https://powerbiz1st-cmd.github.io/interest-rate-clock/ (자동 갱신 워크플로가 `main`에 들어가고 `FRED_API_KEY` Secret이 등록되면 매일 아침 갱신)
- 전체 명세 [SPEC.md](./SPEC.md) · 개발 지침 [CLAUDE.md](./CLAUDE.md) · 진행 상황과 결정 기록 [PROGRESS.md](./PROGRESS.md)

## 기능

| 화면 | 내용 |
|---|---|
| 홈 | 미국 정책금리, 사이클 시계판(레이더 원판 + 지나온 만큼 차오르는 A~F 링 + 나침반 화살표), 1982년 이후 사이클 타임라인과 되감기 재생, 구간 안내·**자산 가이드(예금·채권·부동산·주식, 자금 이동)와 과거 실제 성과 검증**, FOMC 일정 D-day, 미국→한국 요약 |
| 한국 | 한국은행 기준금리 금리시계(1999년~, 금리 사이클 기준), 금통위 일정, 한미 금리차, 한·미 금리 비교 차트 |
| 상세 | 레벨 스코어 판정 근거, 보조 지표(장단기 금리차·실업률·삼 규칙·M2), 구간 × 자산 성과 표 |
| 차트 | 정책금리·근원 CPI·NBER 침체 음영, **사이클 구간 표시** 켜기/끄기, 차트를 누르면 그 시점 금리시계 |
| 설정 | RSS 알림 구독(금리 결정·구간 변경·역행 신호), 데이터 출처 |

위치 계산: 연준(한국은행)의 마지막 결정 방향으로 인상기/인하기를 정하고 금리 수준(레벨 스코어)으로 높이를 정해 **시계 방향으로만** 돈다. 동결은 제자리, 순환과 반대인 결정은 위치를 되돌리지 않고 역행 신호로 표시한다 (`lib/rate-clock/cyclePath.ts`). 국면을 확정 판정하지 않는 참고 안내이며 투자 권유가 아니다.

## 데이터

| 자료 | 출처 |
|---|---|
| 미국 실효금리·목표 레인지(1982~ DFEDTAR + DFEDTARU)·근원 CPI·NBER 침체 | FRED |
| 자산 성과 (나스닥·10년 국채·케이스-실러·3개월 국채), 보조 지표 (T10Y2Y·UNRATE·M2SL) | FRED |
| 한국은행 기준금리 | `ECOS_API_KEY`가 있으면 한국은행 ECOS API, 없으면 [`data/bok-base-rate.json`](./data/bok-base-rate.json) (한국은행 "기준금리 추이" 표를 그대로 옮김) |
| FOMC · 금통위 일정 | [`data/meetings.json`](./data/meetings.json) (공식 페이지에서 확인, 새 연도 일정이 나오면 갱신) |

## 개발 환경

로컬에 Node.js를 설치하지 않고 Docker 컨테이너 안에서 개발한다.

```bash
# 개발 서버 (http://localhost:3000, app + redis)
docker compose -f docker-compose.dev.yml up -d

# 데이터 갱신 (Redis에 계산 결과 저장)
curl -X POST -H "Authorization: Bearer $REFRESH_ADMIN_TOKEN" http://localhost:3000/api/refresh

# 단위 테스트
docker compose -f docker-compose.dev.yml exec dev npm test
```

### E2E 테스트 (Playwright, 데스크톱 + 모바일)

개발 서버를 요청 제한을 올린 채 띄우고 데이터를 갱신한 뒤, Playwright 컨테이너를 같은 도커 네트워크에서 실행한다.
(`dev`라는 호스트명은 Chrome이 `.dev` 도메인처럼 HTTPS로 강제하므로 컨테이너 이름을 쓴다.)

```bash
RATE_LIMIT_PER_MINUTE=2000 docker compose -f docker-compose.dev.yml up -d dev
docker run --rm --network interestrateclock_default \
  -v "$PWD":/work -v interestrateclock_node_modules:/work/node_modules -w /work \
  -e E2E_BASE_URL=http://interestrateclock-dev-1:3000 \
  mcr.microsoft.com/playwright:v1.65.1-noble npx playwright test
```

## 배포 (GitHub Pages)

정적 사이트(데이터 스냅샷 포함)를 `gh-pages` 브랜치로 배포한다.

- **자동**: `.github/workflows/pages.yml`이 매일 한국 시간 07시(와 `main`에 푸시될 때) 스냅샷 → 정적 빌드 → 배포. 저장소 Secrets에 `FRED_API_KEY`(필수), `ECOS_API_KEY`(선택)가 필요하다.
- **수동**: `bash scripts/build-pages.sh` (`.env`의 키를 환경 변수로만 넘김, `--no-push`면 `out/`에 빌드만)

정적 모드(`NEXT_PUBLIC_STATIC_DATA=1`)는 API 대신 `public/data/*.json`을 읽고, 헤더에 "최신 데이터" 대신 데이터 기준일을 표시한다.

## 환경변수

`.env`는 git에 커밋하지 않는다.

- `FRED_API_KEY`: [fred.stlouisfed.org](https://fred.stlouisfed.org)에서 발급
- `ECOS_API_KEY` (선택): [ecos.bok.or.kr](https://ecos.bok.or.kr) 인증키 — 한국은행 기준금리 최신값 자동 반영
- `REDIS_URL`, `REFRESH_ADMIN_TOKEN`: 개발 서버 캐시 / 갱신 API 보호
- `RATE_CLOCK_SPEED_THRESHOLD`: 방향 속도 라벨 임계값 (SPEC.md 4.4절)
- `RATE_LIMIT_PER_MINUTE` (선택): 공개 API IP당 분당 요청 제한, 기본 60

## 디렉토리 구조

- `/app`: 페이지(홈·상세·한국·차트·설정)와 API 라우트, 공유 미리보기 이미지(`/og.png`)
- `/components`, `/components/cycle`: 시계판·사이클 탐색·안내 패널·일정·지표
- `/lib/rate-clock`: 사이클 경계, 레벨 스코어, 방향, 순환 위치, 구간·자산 가이드, 자산 성과, 지표, 일정, RSS
- `/lib/korea`: 한국은행 기준금리 금리시계
- `/lib/pipeline`: 원자료 수집(`sources.ts`)과 전체 계산(`computeAll.ts`) — Redis 갱신과 정적 스냅샷이 함께 씀
- `/scripts`: `snapshot.ts`(정적 데이터), `build-pages.sh`(수동 배포)
- `/data`: 한국은행 기준금리 표, 회의 일정
- `/tests`: 단위 테스트(`vitest`), `/tests/e2e`: 화면 테스트(`playwright`)
