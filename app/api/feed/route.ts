import { NextResponse } from "next/server";
import { getCachedExtra } from "@/lib/redis/cache";

/** RSS 피드 (정적 배포에서는 같은 내용이 /feed.xml 파일로 만들어진다) */
export async function GET() {
  const xml = await getCachedExtra<string>("feed");
  if (!xml) return NextResponse.json({ error: "피드가 아직 준비되지 않았습니다." }, { status: 503 });
  return new NextResponse(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
