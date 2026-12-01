import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** 접근성 자동 점검 (WCAG 2 A/AA). 심각(serious)·치명(critical) 위반이 없어야 한다. */
for (const path of ["/", "/korea", "/detail", "/chart", "/settings"]) {
  for (const theme of ["dark", "light"] as const) {
    test(`접근성 ${path} (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("rate-clock:theme", t), theme);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(4500); // 시계판 첫 애니메이션이 끝난 뒤
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const bad = result.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" / ")}`);
      expect(bad, bad.join("\n")).toEqual([]);
    });
  }
}
