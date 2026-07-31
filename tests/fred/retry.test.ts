import { describe, expect, it, vi } from "vitest";
import { fetchWithRetry } from "@/lib/fred/retry";

// SPEC.md 10.2절 — 재시도/백오프 (delaysMs=[0,0,0]으로 테스트 대기시간 제거)

describe("fetchWithRetry", () => {
  it("첫 시도에 성공하면 재시도 없이 결과를 반환한다", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const result = await fetchWithRetry(fn, [0, 0, 0]);
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("실패 후 재시도해 성공하면 결과를 반환한다", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("fail-1"))
      .mockRejectedValueOnce(new Error("fail-2"))
      .mockResolvedValueOnce("ok");

    const result = await fetchWithRetry(fn, [0, 0, 0]);
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("최대 재시도(3회) 후에도 실패하면 마지막 에러를 던진다", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("always fails"));

    await expect(fetchWithRetry(fn, [0, 0, 0])).rejects.toThrow("always fails");
    expect(fn).toHaveBeenCalledTimes(4); // 최초 시도 + 재시도 3회
  });
});
