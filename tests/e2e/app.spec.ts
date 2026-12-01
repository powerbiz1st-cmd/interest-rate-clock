import { expect, test, type Page } from "@playwright/test";

/** 페이지에서 난 콘솔 오류 모으기 (개발 서버 HMR 웹소켓 경고는 제외) */
function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/webpack-hmr|WebSocket/.test(m.text())) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("홈: 시계판·자산 가이드·FOMC 일정·한국 요약이 보인다", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await expect(page.getByRole("img", { name: /사이클 시계판/ })).toBeVisible();
  await expect(page.getByText("자산 가이드 (코스톨라니 달걀)")).toBeVisible();
  await expect(page.getByRole("heading", { name: /FOMC 일정/ })).toBeVisible();
  await expect(page.getByText("다음 금리 결정").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /미국 금리 흐름이 한국으로/ })).toBeVisible();
  await expect(page.getByText("실제 검증")).toBeVisible();
  expect(errors).toEqual([]);
});

test("홈: 과거 사이클을 고르고 되감기 슬라이더로 달을 바꿀 수 있다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "'09–'20" }).click();
  const slider = page.getByRole("slider", { name: "사이클 안에서 볼 달" });
  await slider.fill("100");
  await expect(page.getByText(/위치에 가까운 구간/)).toBeVisible();
  await expect(page.getByText("2009.06 – 2020.04")).toBeVisible();
});

test("차트: 사이클 구간 표시를 켜고, 차트를 누르면 그 시점 금리시계가 나온다", async ({ page, isMobile }) => {
  const errors = trackErrors(page);
  await page.goto("/chart");
  await page.getByRole("tab", { name: "전체" }).click();
  await page.getByRole("button", { name: "사이클 구간 표시" }).click();
  await expect(page.getByText("1982년 11월 이전은 구간 정보가 없어요")).toBeVisible();
  // 전체 기간 데이터를 다 그린 뒤에 누른다 (사용자처럼 올려 보고 클릭)
  await expect(page.locator(".recharts-line-curve").first()).toBeVisible();
  await page.waitForTimeout(800);
  const box = await page.locator(".chart-box").boundingBox();
  expect(box).not.toBeNull();
  const x = box!.x + box!.width * (isMobile ? 0.8 : 0.85);
  const y = box!.y + box!.height * 0.5;
  await page.mouse.move(x - 10, y);
  await page.mouse.move(x, y);
  await page.mouse.click(x, y);
  await expect(page.getByRole("heading", { name: /금리시계/ }).last()).toBeVisible();
  await expect(page.getByRole("button", { name: "닫기" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("한국: 기준금리·금통위 일정·한국 사이클·한미 비교 차트", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/korea");
  await expect(page.getByRole("heading", { name: "한국 금리시계" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /금융통화위원회 일정/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: "'99–'01" })).toBeVisible();
  await expect(page.getByText("한미 금리차").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /한국 기준금리와 미국 정책금리/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("상세: 보조 지표와 구간별 자산 성과 표", async ({ page }) => {
  await page.goto("/detail");
  await expect(page.getByRole("heading", { name: "장단기 금리차 (10년−2년)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /구간별 자산 성과/ })).toBeVisible();
  await expect(page.locator("table.stats tbody tr")).toHaveCount(6);
});

test("설정: RSS 구독 링크가 있다", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "피드 열기" })).toHaveAttribute("href", /feed/);
});

test("테마: 라이트로 바꾸면 기억되고 시계판 수치가 보인다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "라이트 테마로 전환" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  // 라이트 테마에서는 원판 글씨가 진한 색이어야 한다
  const ink = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--dial-ink").trim());
  expect(ink).toBe("#141a2b");
});
