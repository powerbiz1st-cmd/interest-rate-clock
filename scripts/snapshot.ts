/**
 * 정적 배포(GitHub Pages)용 데이터 스냅샷.
 * FRED(+한국은행 ECOS)에서 원자료를 받아 계산하고, 화면이 읽는 JSON과 RSS 파일을 만든다.
 *
 *   FRED_API_KEY=... [ECOS_API_KEY=...] npx tsx scripts/snapshot.ts public
 *
 * 결과: <dir>/data/{rate-clock,cycles,history-*,korea,assets,indicators}.json, <dir>/feed.xml
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fetchSources } from "@/lib/pipeline/sources";
import { computeAll, HISTORY_RANGES } from "@/lib/pipeline/computeAll";

async function main() {
  const outDir = process.argv[2] ?? "public";
  const now = new Date();
  const src = await fetchSources(now.toISOString().slice(0, 10));
  const snap = computeAll(src, now);

  const dataDir = join(outDir, "data");
  mkdirSync(dataDir, { recursive: true });
  const write = (name: string, v: unknown) => writeFileSync(join(dataDir, name), JSON.stringify(v));
  write("rate-clock.json", snap.rateClock);
  write("cycles.json", { cycles: snap.cycles });
  for (const r of HISTORY_RANGES) write(`history-${r}.json`, snap.histories[r]);
  write("korea.json", snap.korea);
  write("assets.json", snap.assets);
  write("indicators.json", snap.indicators);
  writeFileSync(join(outDir, "feed.xml"), snap.feedXml);

  console.log(
    JSON.stringify({
      asOf: snap.rateClock.asOf,
      usRate: snap.rateClock.policyRate.current,
      krRate: snap.korea.rate,
      krSource: snap.korea.source,
      cycles: snap.cycles.length,
    }),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
