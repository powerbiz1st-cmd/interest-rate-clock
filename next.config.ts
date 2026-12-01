import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Docker 개발 컨테이너 네트워크 호스트명(compose 서비스명/컨테이너명)으로 접근할 때도
  // 개발 서버 리소스(HMR 등)를 허용하기 위함. 프로덕션 빌드에는 영향 없음.
  allowedDevOrigins: ["dev", "interestrateclock-dev-1"],
};

export default nextConfig;
