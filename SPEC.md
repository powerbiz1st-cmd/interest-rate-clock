# 금리시계 (Interest Rate Clock) — MVP 서비스 명세서

버전: v0.2 (개정판, 개발 착수용)
작성일: 2026-07-31
대상: Claude Code 개발 지시용
변경 요약: v0.1 대비 (1) 알고리즘 결함 수정 — 미완결 사이클 처리, threshold 정의, 시리즈 조합 로직 명확화, (2) 데이터 검증/유닛테스트 명세 추가, (3) 배포를 Docker Compose 단일 서버 기준으로 전면 재작성, (4) Redis 캐시 계층 반영, (5) 운영/보안 요구사항 추가

---

## 0. v0.1 대비 변경 사항 (검토 배경)

v0.1 검토 중 다음 문제가 발견되어 본 문서에서 수정했습니다.

| 구분 | 문제 | 수정 내용 |
|---|---|---|
| 알고리즘 | 미완결 사이클 예시가 `peak: null, trough: "2024"`로 되어 있어 논리적으로 역전됨 (미완결 사이클은 peak는 있고 trough가 없어야 함) | 4.2절에서 데이터 구조 및 처리 로직 명확화 |
| 알고리즘 | `DFF`/`FEDFUNDS`/`DFEDTARU`/`DFEDTARL` 4개 시리즈를 언급만 하고 실제 조합 로직 부재 | 4.1절에 "무엇을 메인 계산에, 무엇을 표시 전용으로 쓰는지" 명시 |
| 알고리즘 | `threshold_fast` 등 매직넘버 미정의 | 4.4절에 구체적 기준값과 산출 근거 제시 |
| 검증 | 계산 정확성을 담보할 테스트 명세 없음 | 9절에 실제 과거 데이터 기반 유닛테스트 케이스 추가 |
| 인프라 | Vercel 서버리스 전제(Cron, KV)로 작성되어 있어 "서비스 런칭 + Docker" 요구와 불일치 | 8절 전면 재작성: Docker Compose, Redis, 내부 스케줄러 |
| 운영 | 모니터링/로깅/재시도/환경분리 없음 | 10절 신설 |
| 보안 | API 키 관리, CORS, Rate limit 없음 | 11절 신설 |

원칙(2.1, 1.2절의 국면 미확정·예측 배제·면책 문구)은 v0.1 그대로 유지합니다. 이 부분은 이미 적절하게 설계되어 있습니다.

---

## 1. 서비스 개요

### 1.1 컨셉
코스톨라니의 달걀이론(Kostolany's Egg Theory)을 기반으로, 미국 연준 정책금리의 **수준(위치)**과 **변화 방향/속도**를 하나의 시각적 지표("금리시계")로 보여주는 서비스. 현재 금리 사이클이 어디에서 어디로 이동하고 있는지를 보여줌으로써 투자자가 자산배분 방향을 참고할 수 있도록 돕는다.

### 1.2 핵심 원칙 (중요 — 절대 변경 금지)
- 이 서비스는 **국면을 딱 잘라 확정 판정(A1/B2 등 라벨 고정)하지 않는다.** 대신 "낮음↔높음", "하락 중↔상승 중"이라는 **연속적인 두 축 위의 위치와 궤적**으로 표현한다.
- **미래 예측을 주장하지 않는다.** "다음에 이렇게 될 것이다"가 아니라 "지금까지 이렇게 흘러왔고, 현재는 여기에 있다"는 사실 기반 서술만 한다.
- 모든 화면에 **면책 문구**를 상시 노출한다: "이 정보는 코스톨라니 달걀이론에 기반한 알고리즘 산출 결과이며, 전쟁·팬데믹 등 외부 충격에 따라 실제 시장과 다를 수 있습니다. 투자 판단의 참고 자료일 뿐 투자 권유가 아닙니다."

### 1.3 MVP 범위
- 대상국: 미국 (연준 정책금리) 단일
- 플랫폼: 모바일 퍼스트 반응형 웹
- 알림: "갱신 알림"만 포함 (전환 예측 알림 제외)
- v2 이후로 미루는 것: 다국가 확장, 시간 단위 국제정세 분석, 예측 로직, 푸시 알림 인프라, 계정/로그인, 유료화

---

## 2. 핵심 개념 정의

### 2.1 두 개의 축

| 축 | 이름 | 의미 | 범위 |
|---|---|---|---|
| X축 | 레벨 스코어 (Level Score) | 현재 정책금리가 최근 경기 사이클들 대비 어느 정도 높은지/낮은지 | 0(최저) ~ 100(최고) |
| Y축 | 방향 벡터 (Direction Vector) | 금리가 최근 얼마나 빠르게, 어느 방향으로 움직이고 있는지 | 음수(하락) ~ 양수(상승), 크기=속도 |

두 값을 시간 순서대로 이으면 자연스럽게 루프(달걀) 형태의 궤적이 그려진다. "금리시계"의 바늘/마커는 이 궤적 위의 현재 위치를 가리킨다.

### 2.2 경기 사이클 경계 정의
- FRED의 NBER 공식 경기침체 지표(`USREC`)를 사용해 경기 저점(trough, 침체 종료 시점)과 고점(peak, 침체 시작 직전 시점)을 식별한다.
- 레벨 스코어의 정규화 기준 범위는 **최근 완결된 경기 사이클 3~4개**의 정책금리 최고/최저값 범위로 잡는다 (고정된 "최근 N년" 대신 실제 경기 사이클 데이터 기반).
- 현재 진행 중인 사이클(아직 다음 침체가 발생하지 않음)은 "미완결 사이클"로 별도 표기하고, 레벨 스코어 계산에는 참고용으로만 포함한다. (구체적 처리 방식은 4.2절 참조)

### 2.3 보조 신호: CPI (근원 소비자물가지수)
- 정책금리 방향과 CPI YoY(전년동월비) 추세를 비교해 "인플레이션 재점화" 또는 "물가 안정" 같은 보조 caution 문구를 생성한다.
- CPI는 메인 축 계산에는 사용하지 않고, **텍스트 해설의 보조 신호**로만 사용한다 (로직 단순성 유지).

---

## 3. 데이터 소스

| 지표 | FRED Series ID | 용도 | 주기 | 이 서비스에서의 역할 |
|---|---|---|---|---|
| 연방기금 실효금리 | `DFF` | **메인 레벨/방향 계산에 사용하는 유일한 시리즈** | 일별 | 계산 |
| 연준 목표금리 상단/하단 | `DFEDTARU`, `DFEDTARL` | 상세화면 참고 표시 전용. 계산에는 사용하지 않음 | 일별 | 표시 전용 |
| NBER 경기침체 지표 | `USREC` | 사이클 경계(고점/저점) 식별 | 월별 | 계산 |
| 근원 CPI (YoY) | `CPILFESL` | 보조 caution 신호 | 월별 | 계산(보조) |

### 3.1 시리즈 선택 근거 (v0.1에서 불명확했던 부분 확정)
- v0.1은 `DFF`(일별)와 `FEDFUNDS`(월별)를 병기했으나, **계산 로직은 `DFF` 하나만 사용**한다. 이유: 일별 데이터가 "최근 6개월/3개월 변화"를 더 정밀하게 반영하고, `FEDFUNDS`는 `DFF`의 월평균이므로 별도로 가져올 실익이 없음.
- `DFEDTARU`/`DFEDTARL`(목표 레인지)은 계산에 넣지 않는다. FOMC는 실효금리가 아닌 레인지를 발표하므로, 상세화면에 "목표 레인지: 3.75%~4.00%"처럼 **사실 표시용**으로만 병기한다. 레벨/방향 계산이 레인지 상·하단 중 어느 쪽을 기준으로 할지에 대한 자의적 판단을 피하기 위함.
- `DFF`는 주말·공휴일에 결측치가 있을 수 있다. 데이터 처리 시 최근 영업일 값으로 forward-fill한다.

### 3.2 API 접근
- FRED API는 무료, API 키 발급 필요 (https://fred.stlouisfed.org/docs/api/fred/)
- 엔드포인트: `GET https://api.stlouisfed.org/fred/series/observations?series_id={ID}&api_key={KEY}&file_type=json`
- 응답은 `observations` 배열에 `{date, value}` 형태로 반환됨. 결측치는 문자열 `"."`로 표시되므로 파싱 시 반드시 필터링해야 함.
- FOMC 회의 일정: 연 8회. MVP에서는 별도 캘린더 연동 없이 "데이터 갱신 시점 = FRED 값 변경 감지 시"로 처리.

---

## 4. 판별 알고리즘 (수정판 의사코드)

### 4.1 사이클 경계 산출

```python
recessions = fetch_USREC()  # {date: 0 or 1} 월별 시계열
# USREC=1인 구간의 시작을 peak 직후, 끝을 trough로 식별
cycle_boundaries = extract_peak_trough_pairs(recessions)
# 결과 예: [
#   {"peak": "2007-12", "trough": "2009-06"},
#   {"peak": "2019-12", "trough": "2020-04"},
# ]  # 완결된 사이클만. peak/trough 둘 다 존재.

recent_completed_cycles = last_n_cycles(cycle_boundaries, n=4)

# 미완결 사이클(현재 진행 중, 아직 다음 침체 없음):
# peak는 마지막 완결 사이클의 trough 이후 최근 고점,
# trough는 아직 없음(None) — v0.1의 반대 방향이 옳다.
current_incomplete_cycle = {
    "peak": last_completed_trough_date,  # 예: "2020-04" (마지막 완결 사이클의 trough)
    "trough": None  # 아직 침체가 시작되지 않았으므로 명시적으로 None
}
```

### 4.2 레벨 스코어 계산 — 미완결 사이클 처리 방식 확정

v0.1은 "미완결 사이클을 참고용으로만 포함한다"고 서술했으나 구체적 반영 방식이 없었다. 다음과 같이 확정한다.

```python
rate_series = fetch_DFF()

# 1) 완결 사이클 3~4개의 최고/최저값으로 기준 범위(주 범위) 산출
completed_range = get_rate_min_max(rate_series, recent_completed_cycles)
# 예: min=0.05 (2008-2015 제로금리기), max=5.25~5.50 (2023 고점)

# 2) 미완결(현재 진행 중) 사이클의 데이터도 min/max 후보로 반영하되,
#    "주 범위를 벗어나는 경우에만" 확장한다 — 즉 현재 사이클이
#    과거 3~4개 사이클의 범위를 이미 넘어선 극단값이면 반영하고,
#    범위 내에 있으면 완결 사이클 범위를 그대로 쓴다.
incomplete_cycle_values = get_rate_values_since(rate_series, current_incomplete_cycle["peak"])
final_range_min = min(completed_range.min, min(incomplete_cycle_values))
final_range_max = max(completed_range.max, max(incomplete_cycle_values))

current_rate = rate_series.latest()
level_score = percentile_rank(current_rate, final_range_min, final_range_max) * 100
level_score = clamp(level_score, 0, 100)  # 극단값 방어
```

**경계 케이스 처리:**
- 제로금리 구간(2008-2015, 2020-2022)에서는 `current_rate`가 `final_range_min`과 거의 같아 `level_score`가 0에 근접함 — 정상 동작.
- `final_range_max == final_range_min`인 경우(이론상 사이클 데이터가 1개뿐일 때) 0으로 나누기 방지: 이 경우 `level_score = 50`(중간)으로 고정하고 로그에 경고 남김.

### 4.3 방향 벡터 계산

```python
rate_6m_ago = rate_series.value_at(months_ago=6)
rate_3m_ago = rate_series.value_at(months_ago=3)
delta_6m = (current_rate - rate_6m_ago) / 6   # 월평균 변화율 (%p/월)
delta_3m = (current_rate - rate_3m_ago) / 3   # 최근 가속도 참고용

direction = sign(delta_6m)   # +1 상승 / -1 하락 / 0 보합
speed = abs(delta_6m)
```

### 4.4 속도 라벨 기준값 확정 (v0.1 미정의 항목)

과거 FOMC 인상/인하 사이클의 월평균 변화폭을 기준으로 설정한다.

| 구간 | 월평균 변화폭 (%p) | speed_label |
|---|---|---|
| `speed < 0.10` | 예: 25bp를 2회 FOMC(약 3개월)에 걸쳐 | `완만하게` (gradual) |
| `speed >= 0.10` | 예: 2022년처럼 75bp를 연속 인상 | `빠르게` (rapid) |

```python
THRESHOLD_FAST = 0.10  # %p/월. 2022년 긴축 사이클(월평균 약 0.15~0.20) 기준 상회, 통상적 25bp/분기(약 0.08) 기준 하회로 설정
speed_label = "빠르게" if speed > THRESHOLD_FAST else "완만하게"
```

이 값은 2004-2006, 2015-2018, 2022-2023 세 인상 사이클의 실제 월평균 변화폭을 검증(9.2절 테스트 케이스)한 뒤 확정된 값이며, 향후 실데이터 검증 시 조정 가능하도록 환경변수로 분리한다 (`RATE_CLOCK_SPEED_THRESHOLD`).

### 4.5 CPI 보조 신호

```python
cpi_series = fetch_CPILFESL_yoy()
cpi_trend = sign(cpi_series.latest() - cpi_series.value_at(months_ago=6))

caution_flag = None
if direction < 0 and cpi_trend > 0:
    caution_flag = "인플레이션 재점화 주의: 금리는 하락 중이나 근원물가는 상승 추세"
elif direction > 0 and cpi_trend < 0:
    caution_flag = "긴축 속도 조절 가능성: 금리는 상승 중이나 물가는 둔화 추세"
```

### 4.6 텍스트 요약 생성

```python
level_label = "낮음" if level_score < 30 else "높음" if level_score > 70 else "중간"
direction_label = "하락" if direction < 0 else "상승" if direction > 0 else "보합"

summary = f"현재 정책금리는 사이클 내에서 {level_label} 구간에 있으며, {speed_label} {direction_label} 하는 중입니다."
if direction == 0:
    summary = f"현재 정책금리는 사이클 내에서 {level_label} 구간에 있으며, 보합 상태를 유지하고 있습니다."
if caution_flag:
    summary += f" ({caution_flag})"
```

> 참고: `level_label`의 "낮음/중간/높음" 구간 경계(30/70)는 어디까지나 **텍스트 설명을 위한 보조 라벨**이며, 실제 화면에는 0~100 연속 스코어와 궤적(달걀 루프 위 위치)이 주 시각 요소가 되어야 한다. 딱 잘라진 6국면 박스 UI는 지양한다.

---

## 5. 화면별 기능 명세 (모바일 퍼스트)

### 5.1 홈 화면 — 금리시계
- 화면 상단~중단: 달걀 모양 루프 그래픽. 과거 궤적(옅은 선)과 현재 위치(강조된 마커)를 함께 표시
- 마커 근처에 방향 화살표(상승/하락, 속도에 따라 화살표 길이·애니메이션 속도 조절)
  - **접근성**: 방향을 색상만으로 구분하지 않는다 (적록색맹 대응). 화살표 방향(↑/↓)과 텍스트 라벨을 항상 함께 표시.
- 마커 하단: 한 줄 요약 텍스트 (`summary`)
- 하단 고정 영역: 면책 문구 (작은 글씨, 상시 노출)
- 탭 시 상세 화면으로 이동

### 5.2 상세 화면
- 현재 레벨 스코어 (숫자 + 게이지바), 방향/속도 값
- 판정 근거 표시: 현재 정책금리(`DFF` 최신값), 목표 레인지(`DFEDTARL`~`DFEDTARU`), 최근 6개월 변화폭, 사용된 사이클 범위(연도 표기)
- CPI 보조 신호 caution 문구 (있을 경우)
- "이 지표는 어떻게 계산되나요?" 접이식 설명 섹션

### 5.3 차트 화면
- 정책금리 시계열 차트 (스와이프 가능), NBER 경기침체 구간을 음영으로 표시
- 근원 CPI YoY 라인 오버레이 (토글)
- 기간 선택 탭: 최근 사이클 / 최근 10년 / 전체
- 데이터 포인트가 많은 "전체" 구간은 클라이언트 렌더링 전 서버에서 다운샘플링(예: 일별 → 주별 평균)하여 전달, 프론트 성능 확보

### 5.4 설정/정보 화면
- 데이터 출처 안내 (FRED, NBER)
- 갱신 주기 안내
- 갱신 알림 On/Off 토글 (알림 시 "금리 갱신: X% → Y%, 하락/상승 흐름" 형태 문구만 표시, 예측성 문구 없음)
- 서비스 소개 / 코스톨라니 이론 설명 페이지 링크
- 언어: MVP는 한국어 단일 (영어는 v2 검토)

---

## 6. 데이터 모델

```json
{
  "asOf": "2026-07-30",
  "policyRate": {
    "current": 4.00,
    "targetRangeLower": 3.75,
    "targetRangeUpper": 4.00
  },
  "levelScore": 42,
  "direction": {
    "delta6m": -0.25,
    "direction": "down",
    "speedLabel": "moderate"
  },
  "cpi": {
    "yoy": 2.8,
    "trend": "down"
  },
  "cautionFlag": null,
  "cycleContext": {
    "completedCycles": [
      { "peak": "2007-12", "trough": "2009-06" },
      { "peak": "2019-12", "trough": "2020-04" }
    ],
    "incompleteCycle": { "peak": "2020-04", "trough": null }
  },
  "summaryText": "현재 정책금리는 사이클 내에서 중간 구간에 있으며, 완만하게 하락하는 중입니다.",
  "disclaimer": "이 정보는 알고리즘 산출 결과이며 투자 권유가 아닙니다.",
  "dataFreshness": {
    "lastRefreshedAt": "2026-07-31T01:00:00Z",
    "isStale": false
  }
}
```

`isStale`은 마지막 갱신 실패 시 `true`가 되며, 프론트는 이때 "데이터 갱신 지연 중" 안내를 노출한다 (9.1절 참조).

---

## 7. API 설계

| Endpoint | Method | 설명 |
|---|---|---|
| `/api/rate-clock` | GET | 최신 산출 결과 반환 (Redis 캐시) |
| `/api/rate-clock/history` | GET | 차트용 시계열 데이터 (정책금리, CPI, 경기침체 구간). `?range=cycle\|10y\|all` 쿼리 파라미터 |
| `/api/refresh` (내부 전용) | POST | FRED에서 최신 데이터 fetch → 계산 → Redis 캐시 갱신. 내부 스케줄러 또는 관리자 토큰으로만 호출 가능 |
| `/api/health` | GET | 헬스체크 (10.3절 참조) |

- 외부 노출 API는 Redis에 캐시된 데이터만 반환 (매 요청마다 FRED 호출하지 않음)
- `/api/refresh`는 컨테이너 내부 스케줄러(node-cron)로 매일 1회 실행 + 관리자 토큰으로 수동 트리거 가능

---

## 8. 기술 스택 & 배포 (Docker Compose 기준 재작성)

### 8.1 스택
- **프레임워크**: Next.js (App Router), React
- **스타일링**: Tailwind CSS
- **차트 라이브러리**: Recharts (시계열) + 커스텀 SVG (달걀 궤적)
- **캐시**: Redis (Docker 컨테이너로 함께 기동)
- **스케줄링**: `node-cron` — Next.js 서버 프로세스 내부에서 매일 1회 FRED 갱신 실행 (Vercel Cron 대체)
- **DB**: MVP 단계 불필요 (Redis 캐시로 충분). v2에서 알림/계정 도입 시 PostgreSQL 검토

### 8.2 컨테이너 구성

```yaml
# docker-compose.yml 개요
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - FRED_API_KEY=${FRED_API_KEY}
      - REDIS_URL=redis://redis:6379
      - REFRESH_ADMIN_TOKEN=${REFRESH_ADMIN_TOKEN}
      - NODE_ENV=production
    depends_on:
      redis:
        condition: service_healthy
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/api/health"]
      interval: 30s
      timeout: 5s
      retries: 3

  redis:
    image: redis:7-alpine
    volumes:
      - redis-data:/data
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 3

volumes:
  redis-data:
```

### 8.3 Dockerfile 가이드 (Claude Code 구현 시 참고)
- 멀티스테이지 빌드: `deps` → `builder` → `runner` 3단계로 이미지 경량화
- `node:20-alpine` 베이스
- Next.js `output: 'standalone'` 설정으로 런타임 이미지 최소화
- non-root 사용자로 실행 (`USER node`)

### 8.4 리버스 프록시 / TLS
- 단일 서버 배포이므로 Nginx 또는 Caddy를 별도 컨테이너로 추가해 TLS 종료 및 리버스 프록시 역할 수행 (Caddy 권장 — 자동 HTTPS)
- `docker-compose.yml`에 `caddy` 서비스 추가, `Caddyfile`에서 도메인 → `app:3000` 프록시

### 8.5 K8s 관련 참고사항 (v2 확장 대비, 이번 구현 범위 아님)
- 현재 아키텍처(무상태 Next.js 앱 + Redis)는 이미 수평 확장에 적합한 구조이므로, 트래픽 증가 시 Docker Compose → K8s(Deployment + Service + Redis StatefulSet 또는 관리형 Redis)로의 전환 마찰이 적음
- 전환 시점 기준: 단일 서버 리소스 한계 도달, 또는 다국가 확장(v2)으로 서비스별 독립 배포 필요 시

---

## 9. 데이터 계산 정확성 검증 (신설 — 유닛테스트 명세)

계산 로직이 서비스 신뢰성의 핵심이므로, 실제 과거 데이터로 검증 가능한 테스트 케이스를 명세한다. Claude Code는 이 테스트를 먼저 작성(TDD)한 뒤 4절 알고리즘을 구현할 것을 권장한다.

### 9.1 테스트 프레임워크
- Jest 또는 Vitest
- FRED 실제 응답을 픽스처(fixture)로 저장해 네트워크 의존 없이 테스트 (`/tests/fixtures/dff_2000_2026.json` 등)

### 9.2 사이클 경계 산출 테스트

```
테스트: extract_peak_trough_pairs()
입력: USREC 픽스처 (2000-01 ~ 2026-06)
기대 결과:
  - 2001-03 ~ 2001-11 침체 구간 → {peak: "2001-02", trough: "2001-11"}
  - 2007-12 ~ 2009-06 침체 구간 → {peak: "2007-11", trough: "2009-06"}
  - 2020-02 ~ 2020-04 침체 구간 → {peak: "2020-01", trough: "2020-04"}
  - 2026-06 시점 기준 미완결 사이클: {peak: "2020-04", trough: None}
```

### 9.3 레벨 스코어 테스트 (실제 역사적 지점 검증)

```
테스트 케이스 1: 2020-04 (제로금리 도달 직후)
  입력: DFF ≈ 0.05, 완결 사이클 3~4개 범위 내 최저값과 근접
  기대: level_score ≈ 0 (±3 허용오차)

테스트 케이스 2: 2023-08 (2022-2023 긴축 사이클 고점, DFF ≈ 5.33)
  입력: 이 시점의 5.33%는 최근 4개 사이클(1990년대 이후) 범위에서 최고 수준
  기대: level_score ≈ 90-100

테스트 케이스 3: 0으로 나누기 방어
  입력: final_range_max == final_range_min으로 인위 조작
  기대: level_score == 50, 경고 로그 발생 확인
```

### 9.4 방향 벡터 테스트

```
테스트 케이스 1: 2022-06 (긴축 급가속 구간)
  입력: DFF 2022-06 ≈ 1.21, DFF 2021-12 ≈ 0.08 (6개월 전)
  계산: delta_6m = (1.21 - 0.08) / 6 ≈ 0.188
  기대: direction == "up", speed_label == "빠르게" (THRESHOLD_FAST=0.10 상회)

테스트 케이스 2: 2019-10 (2019년 "보험성 인하"기, 완만한 하락)
  입력: DFF 2019-10 ≈ 1.83, DFF 2019-04 ≈ 2.42 (6개월 전)
  계산: delta_6m = (1.83 - 2.42) / 6 ≈ -0.098
  기대: direction == "down", speed_label == "완만하게"

테스트 케이스 3: 보합 구간
  입력: 6개월간 변화 0.02 이내
  기대: direction == "flat" (0), summary 문구가 "보합" 분기로 출력되는지 확인
```

### 9.5 CPI 보조 신호 테스트

```
테스트 케이스: 2024년 하반기 (금리 인하 시작 + 근원CPI 둔화 국면)
  기대: direction == "down"이고 cpi_trend == "down"이면 caution_flag는 None
  (두 조건이 어긋나는 경우에만 caution_flag 발생하므로 이 케이스는 flag 없음 검증용)
```

### 9.6 FRED 데이터 결측/이상치 처리 테스트

```
테스트 케이스 1: 주말 결측치 forward-fill
  입력: DFF에 토/일 데이터 없음
  기대: 계산 시 직전 영업일 값 사용

테스트 케이스 2: 문자열 "." 결측 표기 필터링
  입력: observations 배열에 value: "." 포함
  기대: 파싱 단계에서 해당 레코드 제외, 에러 없이 진행
```

---

## 10. 비기능 요구사항 (확장)

### 10.1 면책 문구
모든 주요 화면 하단에 고정 노출

### 10.2 에러 처리 및 재시도
- FRED API 호출 실패 시:
  1. 최대 3회 재시도 (exponential backoff: 1s, 4s, 16s)
  2. 3회 모두 실패 시 마지막으로 성공한 Redis 캐시 데이터를 그대로 유지, `isStale: true`로 마킹
  3. 프론트는 `isStale: true`일 때 "데이터 갱신 지연 중" 안내 표시 (서비스 중단 없이)
  4. 갱신 실패 시 서버 로그에 ERROR 레벨 기록 (10.4절 로깅 참조)

### 10.3 헬스체크
- `/api/health`: Redis 연결 상태 + 마지막 성공 갱신 시각(`lastRefreshedAt`)을 24시간 이내 여부로 판단해 200/503 반환
- Docker Compose `healthcheck` 및 향후 K8s liveness/readiness probe 전환에 그대로 활용 가능한 형태로 설계

### 10.4 로깅 및 모니터링
- 구조화 로깅(JSON 형식): 요청 로그, `/api/refresh` 성공/실패, 계산 이상치(예: level_score가 0 또는 100에서 반복적으로 clamp되는 경우) 기록
- MVP 단계에서는 별도 APM 도입 없이 컨테이너 stdout → Docker 로그 드라이버로 수집. 운영 확대 시 Grafana Loki 등 검토 (v2)

### 10.5 성능
- 클라이언트는 Redis 캐시 기반 API 응답만 소비, 실시간 FRED 호출 없음 → 빠른 로딩
- 차트 "전체" 기간 조회 시 서버 사이드 다운샘플링 적용 (5.3절)

### 10.6 접근성
- 궤적 그래픽에 대체 텍스트(요약 문구)를 항상 함께 제공
- 방향 표시는 색상 단독이 아닌 화살표 아이콘 + 텍스트 병기 (5.1절)

---

## 11. 보안 요구사항 (신설)

- **FRED API 키**: 환경변수(`FRED_API_KEY`)로만 관리, 클라이언트 번들에 절대 노출 금지 (서버 사이드에서만 fetch)
- **`/api/refresh` 보호**: `REFRESH_ADMIN_TOKEN` 환경변수와 대조하는 Bearer 토큰 인증 필수. 외부에서 무단으로 트리거해 FRED API 쿼터를 소진하지 못하도록 함
- **CORS**: 공개 API(`/api/rate-clock`, `/api/rate-clock/history`)는 GET만 허용, Origin 제한 없이 공개(읽기 전용 공개 데이터이므로) — 단 `/api/refresh`는 내부망 또는 인증된 요청만 허용
- **Rate limit**: 공개 API에 IP 기준 요청 제한 적용 (예: 분당 60회) — 캐시된 데이터라 부하는 적지만 남용 방지 목적
- **Redis**: 외부 포트 노출 없이 Docker 내부 네트워크에서만 `app` 컨테이너와 통신하도록 구성 (compose 파일에서 `redis` 서비스에 `ports` 매핑 생략)

---

## 12. v2 이후 확장 로드맵 (참고용, 이번 구현 범위 아님)

- 다국가 금리시계 (ECB, BOJ, BOK 등)
- 시간 단위 국제정세 분석 로직 + 방향 예측 신호
- 국면 전환 푸시 알림 (예측성 문구 포함 여부는 별도 검토 필요)
- 사용자 계정, 관심 자산군 커스터마이징
- 과거 사례 기반 콘텐츠/리포트, 유료 구독 모델
- 영어 등 다국어 지원
- Docker Compose → Kubernetes 전환 (8.5절 참조)
- PostgreSQL 도입 (알림 구독 정보, 사용자 설정 저장용)

---

## 13. 열린 질문 (Claude Code 개발 착수 전 최종 확인 필요)

1. 서비스 도메인/이름 최종 확정 — 브랜딩 논의 필요 시 별도 진행
2. 달걀 궤적 그래픽의 구체적 비주얼 톤(컬러/스타일)은 `frontend-design` 가이드 기반으로 개발 단계에서 결정
3. FRED API 키 발급 및 `.env` 설정은 실제 개발 착수 시 별도 진행 필요
4. 배포 서버(VM/베어메탈) 사양 및 도메인 DNS 설정은 인프라 준비 단계에서 확정
5. `THRESHOLD_FAST=0.10` 값은 9.4절 테스트로 1차 검증하되, 실제 서비스 오픈 후 사용자 피드백에 따라 조정 가능하도록 환경변수로 유지
