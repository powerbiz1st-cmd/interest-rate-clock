import { describe, expect, it } from "vitest";
import { isRateLimited } from "@/lib/http/rateLimit";

describe("isRateLimited", () => {
  it("같은 창(window) 안에서 60회까지는 제한되지 않고, 61번째부터 제한된다", () => {
    const clientId = `test-client-${Math.random()}`;
    const now = Date.now();

    for (let i = 0; i < 60; i++) {
      expect(isRateLimited(clientId, now)).toBe(false);
    }
    expect(isRateLimited(clientId, now)).toBe(true);
  });

  it("창(window)이 지나면 다시 허용된다", () => {
    const clientId = `test-client-${Math.random()}`;
    const now = Date.now();

    for (let i = 0; i < 61; i++) {
      isRateLimited(clientId, now);
    }
    expect(isRateLimited(clientId, now + 60_001)).toBe(false);
  });
});
