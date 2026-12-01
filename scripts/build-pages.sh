#!/usr/bin/env bash
# GitHub Pages용 정적 사이트를 로컬에서 빌드·배포한다 (매일 자동 배포는 .github/workflows/pages.yml).
#
# 1) 소스를 임시 컨테이너(node:20)에 복사하고 (.env 파일은 복사하지 않음)
# 2) FRED·한국은행 자료로 데이터 스냅샷을 만든 뒤 (scripts/snapshot.ts)
# 3) API 라우트를 빼고 정적 export 빌드
# 4) 결과를 gh-pages 브랜치에 강제 푸시
#
# 사용법: bash scripts/build-pages.sh [--no-push]
#   .env의 FRED_API_KEY(필수)·ECOS_API_KEY(선택)를 환경 변수로만 넘긴다.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_NAME="interest-rate-clock"
OWNER="powerbiz1st-cmd"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/out"

envval() { grep -E "^$1=" "$REPO_DIR/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '\r"' || true; }
export FRED_API_KEY="${FRED_API_KEY:-$(envval FRED_API_KEY)}"
export ECOS_API_KEY="${ECOS_API_KEY:-$(envval ECOS_API_KEY)}"
[ -n "$FRED_API_KEY" ] || { echo "FRED_API_KEY가 필요합니다 (.env 또는 환경 변수)"; exit 1; }

echo "▶ 스냅샷 + 정적 빌드 중 (node:20-alpine)"
# Windows(Git Bash)에서는 도커에 넘길 경로를 Windows 경로로 바꿔야 한다
hostpath() { if command -v cygpath >/dev/null 2>&1; then cygpath -w "$1"; else echo "$1"; fi; }
MSYS_NO_PATHCONV=1 docker run --rm \
  -e FRED_API_KEY -e ECOS_API_KEY \
  -e SITE_URL="https://$OWNER.github.io/$REPO_NAME" \
  -v "$(hostpath "$REPO_DIR")":/src:ro -v "$(hostpath "$WORK/out")":/out \
  node:20-alpine sh -c '
    set -e
    mkdir /build && cd /src
    tar --exclude=./node_modules --exclude=./.next --exclude=./.git --exclude=./out --exclude="./.env*" -cf - . | tar -xf - -C /build
    cd /build
    npm ci --no-audit --no-fund --loglevel=error
    npx tsx scripts/snapshot.ts public
    rm -rf app/api
    STATIC_EXPORT=1 NEXT_PUBLIC_STATIC_DATA=1 NEXT_PUBLIC_BASE_PATH=/'"$REPO_NAME"' NEXT_PUBLIC_SITE_ORIGIN=https://'"$OWNER"'.github.io npx next build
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
