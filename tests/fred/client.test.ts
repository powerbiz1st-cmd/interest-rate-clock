import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchDFF, fetchUSREC } from "@/lib/fred/client";

// 실제 FRED 키가 없는 상태에서도 클라이언트 로직(URL 구성, 키 누락 처리, 응답 파싱)을
// 네트워크 의존 없이 검증한다. 실데이터 검증은 FRED_API_KEY 발급 후 별도 진행 필요
// (CLAUDE.md 2절).

describe("fetchFredSeries", () => {
  const originalKey = process.env.FRED_API_KEY;

  afterEach(() => {
    process.env.FRED_API_KEY = originalKey;
    vi.unstubAllGlobals();
  });

  it("FRED_API_KEY가 없으면 명확한 에러를 던진다", async () => {
    delete process.env.FRED_API_KEY;
    await expect(fetchDFF()).rejects.toThrow(/FRED_API_KEY/);
  });

  it("응답을 파싱하고 '.' 결측치를 제외한다", async () => {
    process.env.FRED_API_KEY = "test-key";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      json: async () => ({
        observations: [
          { date: "2024-01-01", value: "5.33" },
          { date: "2024-01-02", value: "." },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchDFF();

    expect(result).toEqual([{ date: "2024-01-01", value: 5.33 }]);
    const calledUrl = new URL(fetchMock.mock.calls[0][0] as string);
    expect(calledUrl.searchParams.get("series_id")).toBe("DFF");
    expect(calledUrl.searchParams.get("api_key")).toBe("test-key");
    expect(calledUrl.searchParams.get("file_type")).toBe("json");
  });

  it("USREC 응답은 월(YYYY-MM) 단위 UsrecPoint로 변환된다", async () => {
    process.env.FRED_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: "OK",
        json: async () => ({
          observations: [
            { date: "2020-02-01", value: "1" },
            { date: "2020-03-01", value: "0" },
          ],
        }),
      }),
    );

    const result = await fetchUSREC();

    expect(result).toEqual([
      { date: "2020-02", value: 1 },
      { date: "2020-03", value: 0 },
    ]);
  });
});
