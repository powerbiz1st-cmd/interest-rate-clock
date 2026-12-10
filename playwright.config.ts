import { defineConfig, devices } from "@playwright/test";

/**
 * 실제 화면 E2E 테스트. 개발 서버가 떠 있고 데이터가 갱신된 상태에서 실행한다.
 *   docker 네트워크 안에서: E2E_BASE_URL=http://interestrateclock-dev-1:3000 npx playwright test
 *   ("dev"라는 호스트명은 Chrome이 .dev 최상위 도메인처럼 HTTPS로 강제해서 쓰면 안 된다)
 * (README의 "E2E 테스트" 참고)
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
