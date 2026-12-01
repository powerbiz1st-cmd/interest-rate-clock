#!/usr/bin/env bash
# GitHub Pages용 정적 사이트 빌드 + 배포.
#
# 1) 실행 중인 로컬 서버(http://localhost:3000)에서 최신 계산 결과를 JSON 스냅샷으로 받는다
#    (먼저 POST /api/refresh로 데이터를 갱신해 두세요).
# 2) 소스를 임시 컨테이너에 복사해 API 라우트를 빼고 정적 export 빌드 (.env는 복사하지 않음).
# 3) 결과를 gh-pages 브랜치에 강제 푸시한다.
#
# 사용법: bash scripts/build-pages.sh [--no-push]
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BASE_PATH="/interest-rate-clock"
API="${API:-http://localhost:3000}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/data" "$WORK/out"

echo "▶ 데이터 스냅샷 받는 중 ($API)"
curl -fsS "$API/api/rate-clock" -o "$WORK/data/rate-clock.json"
curl -fsS "$API/api/rate-clock/cycles" -o "$WORK/data/cycles.json"
for r in cycle 10y all; do
  curl -fsS "$API/api/rate-clock/history?range=$r" -o "$WORK/data/history-$r.json"
done

echo "▶ 정적 빌드 중 (node:20-alpine)"
# Windows(Git Bash)에서는 도커에 넘길 경로를 Windows 경로로 바꿔야 한다
hostpath() { if command -v cygpath >/dev/null 2>&1; then cygpath -w "$1"; else echo "$1"; fi; }
MSYS_NO_PATHCONV=1 docker run --rm \
  -v "$(hostpath "$REPO_DIR")":/src:ro -v "$(hostpath "$WORK/data")":/data:ro -v "$(hostpath "$WORK/out")":/out \
  node:20-alpine sh -c '
    set -e
    mkdir /build && cd /src
    tar --exclude=./node_modules --exclude=./.next --exclude=./.git --exclude=./out --exclude="./.env*" -cf - . | tar -xf - -C /build
    cd /build
    rm -rf app/api
    mkdir -p public/data && cp /data/*.json public/data/
    npm ci --no-audit --no-fund --loglevel=error
    STATIC_EXPORT=1 NEXT_PUBLIC_STATIC_DATA=1 NEXT_PUBLIC_BASE_PATH='"$BASE_PATH"' npx next build
    touch out/.nojekyll
    cp -r out/. /out/
  '

if [ "${1:-}" = "--no-push" ]; then
  rm -rf "$REPO_DIR/out" && cp -r "$WORK/out" "$REPO_DIR/out"
  echo "✔ 빌드만 완료: $REPO_DIR/out"
  exit 0
fi

echo "▶ gh-pages 브랜치로 배포 중"
REMOTE="$(git -C "$REPO_DIR" remote get-url origin)"
cd "$WORK/out"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$REPO_DIR" config user.name)" -c user.email="$(git -C "$REPO_DIR" config user.email)" \
  commit -q -m "deploy: 금리시계 정적 사이트 ($(date +%Y-%m-%d))"
git push -q -f "$REMOTE" gh-pages
echo "✔ 배포 완료"
