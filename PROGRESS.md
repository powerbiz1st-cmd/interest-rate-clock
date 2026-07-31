# 금리시계 프로젝트 진행 상황

마지막 갱신: 2026-07-31 (단계 0 완료)

## 진행 단계 체크리스트

- [x] 단계 0 — 프로젝트 스캐폴딩
- [ ] 단계 1 — 데이터 계층 + 유닛테스트 (TDD)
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

## 확인 필요 항목 (사용자 응답 대기)

(사용자 판단이 필요한 질문을 여기에 쌓아둘 것)

## 테스트 결과 요약

(단계 1 완료 시 npm test 결과 요약 기록)

## 알려진 이슈 / TODO

- `npm audit`에서 high severity 취약점 12건 보고됨 (create-next-app 기본 의존성 기준). MVP 진행에 즉시 영향은 없으나 단계 5 보안 점검 시 재확인 필요.
