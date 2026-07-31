import Redis from "ioredis";

let client: Redis | null = null;

/** SPEC.md 7절/11절: Redis는 서버 프로세스 내에서 REDIS_URL로만 연결한다 (외부 포트 미노출). */
export function getRedisClient(): Redis {
  if (!client) {
    const url = process.env.REDIS_URL ?? "redis://localhost:6379";
    client = new Redis(url, { maxRetriesPerRequest: 3 });
  }
  return client;
}
