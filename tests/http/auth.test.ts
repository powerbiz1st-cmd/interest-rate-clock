import { afterEach, describe, expect, it } from "vitest";
import { verifyAdminToken } from "@/lib/http/auth";

describe("verifyAdminToken", () => {
  const originalToken = process.env.REFRESH_ADMIN_TOKEN;

  afterEach(() => {
    process.env.REFRESH_ADMIN_TOKEN = originalToken;
  });

  it("올바른 Bearer 토큰이면 true를 반환한다", () => {
    process.env.REFRESH_ADMIN_TOKEN = "secret-token-123";
    const request = new Request("http://localhost/api/refresh", {
      headers: { authorization: "Bearer secret-token-123" },
    });
    expect(verifyAdminToken(request)).toBe(true);
  });

  it("토큰이 틀리면 false를 반환한다", () => {
    process.env.REFRESH_ADMIN_TOKEN = "secret-token-123";
    const request = new Request("http://localhost/api/refresh", {
      headers: { authorization: "Bearer wrong-token" },
    });
    expect(verifyAdminToken(request)).toBe(false);
  });

  it("Authorization 헤더가 없으면 false를 반환한다", () => {
    process.env.REFRESH_ADMIN_TOKEN = "secret-token-123";
    const request = new Request("http://localhost/api/refresh");
    expect(verifyAdminToken(request)).toBe(false);
  });

  it("REFRESH_ADMIN_TOKEN 자체가 설정되지 않았으면 항상 false다", () => {
    delete process.env.REFRESH_ADMIN_TOKEN;
    const request = new Request("http://localhost/api/refresh", {
      headers: { authorization: "Bearer anything" },
    });
    expect(verifyAdminToken(request)).toBe(false);
  });
});
