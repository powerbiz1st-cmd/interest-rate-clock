# 금리시계 (Interest Rate Clock)

코스톨라니의 달걀이론을 기반으로 미국 연준 정책금리의 수준과 방향을 시각화하는 서비스. 전체 명세는 [SPEC.md](./SPEC.md), 개발 진행 지침은 [CLAUDE.md](./CLAUDE.md), 현재 진행 상황은 [PROGRESS.md](./PROGRESS.md)를 참고.

## 개발 환경

로컬에 Node.js를 설치하지 않고 Docker 컨테이너 안에서 개발한다. 모든 `npm` 명령은 `docker-compose.dev.yml`을 통해 실행한다.

```bash
# 의존성 설치 (최초 1회 또는 package.json 변경 시)
docker compose -f docker-compose.dev.yml run --rm dev npm install

# 개발 서버 기동 (http://localhost:3000)
docker compose -f docker-compose.dev.yml up

# 테스트 실행
docker compose -f docker-compose.dev.yml run --rm dev npm test

# 임의의 1회성 명령 실행
docker compose -f docker-compose.dev.yml run --rm dev <command>
```

운영용 `docker-compose.yml`(app+redis+caddy)은 단계 4에서 별도로 작성한다.

## 환경변수

`.env.example`을 복사해 `.env`로 만든 뒤 값을 채운다. `.env`는 git에 커밋하지 않는다.

- `FRED_API_KEY`: [fred.stlouisfed.org](https://fred.stlouisfed.org)에서 발급 (발급 절차는 CLAUDE.md 2절 참조)
- `REDIS_URL`, `REFRESH_ADMIN_TOKEN`: 단계 2 이후 사용
- `RATE_CLOCK_SPEED_THRESHOLD`: 방향 속도 라벨 임계값 (SPEC.md 4.4절)

## 디렉토리 구조

- `/app`: Next.js App Router 페이지/라우트
- `/lib/rate-clock`: 사이클 경계, 레벨 스코어, 방향 벡터 등 계산 로직
- `/lib/fred`: FRED API 클라이언트
- `/tests`: 유닛테스트 및 픽스처(`/tests/fixtures`)
