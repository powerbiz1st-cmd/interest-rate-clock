import type { NextConfig } from "next";

/**
 * STATIC_EXPORT=1 이면 GitHub Pages용 정적 사이트로 빌드한다 (scripts/build-pages.sh).
 * 이때는 API 라우트 없이 public/data의 JSON 스냅샷을 읽고, 저장소 이름 경로(/interest-rate-clock) 아래에 놓인다.
 */
const isStaticExport = process.env.STATIC_EXPORT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // Docker 개발 컨테이너 네트워크 호스트명(compose 서비스명/컨테이너명)으로 접근할 때도
  // 개발 서버 리소스(HMR 등)를 허용하기 위함. 프로덕션 빌드에는 영향 없음.
  allowedDevOrigins: ["dev", "interestrateclock-dev-1"],
  ...(isStaticExport
    ? { output: "export" as const, basePath, trailingSlash: true, images: { unoptimized: true } }
    : {}),
};

export default nextConfig;
