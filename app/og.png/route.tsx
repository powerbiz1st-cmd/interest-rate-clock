import { ImageResponse } from "next/og";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cyclePathFromResult } from "@/lib/rate-clock/cyclePath";
import { zoneForAngle } from "@/lib/rate-clock/cycleZones";
import type { CachedRateClockResult } from "@/lib/rate-clock/model";
import type { KoreaSnapshot } from "@/lib/korea/koreaClock";

/**
 * 링크 공유 미리보기 이미지 (/og.png) (카카오톡·SNS). 정적 배포 빌드 때 public/data 스냅샷으로 한 번 그려 둔다.
 * 스냅샷이 없으면(개발 서버) 서비스 소개만 그린다.
 */
export const dynamic = "force-static";
const size = { width: 1200, height: 630 };

function readJson<T>(name: string): T | null {
  const p = join(process.cwd(), "public", "data", name);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as T) : null;
}

/** 쓰는 글자만 담은 한글 글꼴 (구글 폰트, 미리보기 이미지 전용) */
async function loadFont(text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@700&text=${encodeURIComponent(text)}`)
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

/** /og.png — 정적 export 때 확장자가 붙은 실제 PNG 파일로 만들어진다 (GitHub Pages가 이미지로 내려주도록) */
export async function GET() {
  const us = readJson<CachedRateClockResult>("rate-clock.json");
  const kr = readJson<KoreaSnapshot>("korea.json");

  let usLine = "미국 연준 정책금리";
  let usZone = { name: "경기 사이클 위치", color: "#4f8dff", letters: "A~F" };
  if (us) {
    const path = cyclePathFromResult(us.trajectory, { asOf: us.asOf, levelScore: us.levelScore, delta6m: us.direction.delta6m, ...us.policyMove });
    const z = zoneForAngle(path.points[path.points.length - 1].angle);
    usLine = `미국 ${us.policyRate.current.toFixed(2)}%`;
    usZone = { name: z.name, color: z.color, letters: `${z.from}→${z.to}` };
  }
  let krLine = "";
  let krColor = "#ff8a3d";
  if (kr) {
    const c = kr.cycles[kr.cycles.length - 1];
    const z = zoneForAngle(c.points[c.points.length - 1].angle);
    krLine = `한국 ${kr.rate.toFixed(2)}% · ${z.from}→${z.to} ${z.short}`;
    krColor = z.color;
  }
  const asOf = us ? `${us.asOf.replaceAll("-", ".")} 기준` : "";

  const text = `금리시계${usLine}${usZone.name}${usZone.letters}${krLine}${asOf}코스톨라니 달걀이론으로 보는 금리 사이클→.%0123456789`;
  const font = await loadFont(text);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 72,
          background: "radial-gradient(900px 600px at 105% -10%, rgba(37,99,235,0.45), transparent 60%), radial-gradient(760px 760px at 108% 70%, rgba(234,88,12,0.4), transparent 62%), #05070d",
          color: "#e9edf7",
          fontFamily: "Plex",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 56, height: 56, borderRadius: 16, background: "linear-gradient(135deg,#4f8dff,#8b5cf6)", display: "flex" }} />
            <div style={{ fontSize: 40 }}>금리시계</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ fontSize: 88, letterSpacing: -2 }}>{usLine}</div>
            <div style={{ display: "flex", fontSize: 46, color: usZone.color }}>
              {usZone.letters} {usZone.name}
            </div>
            {krLine && <div style={{ fontSize: 36, color: krColor }}>{krLine}</div>}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#8b94a9" }}>
            <span>코스톨라니 달걀이론으로 보는 금리 사이클</span>
            <span>{asOf}</span>
          </div>
        </div>
        <div style={{ display: "flex", width: 360, alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              width: 320,
              height: 320,
              borderRadius: 999,
              border: `22px solid ${usZone.color}`,
              boxShadow: `0 0 60px ${usZone.color}`,
              display: "flex",
            }}
          />
        </div>
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Plex", data: font, weight: 700, style: "normal" }] : [] },
  );
}
