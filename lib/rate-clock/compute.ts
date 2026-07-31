import type { RateSeries } from "@/lib/fred/series";
import type { UsrecPoint } from "./types";
import { extractPeakTroughPairs } from "./cycles";
import { computeLevelScore } from "./levelScore";
import { computeDirection } from "./direction";
import { computeCautionFlag, computeCpiTrend } from "./cpi";
import { generateSummary } from "./summary";
import { DISCLAIMER_TEXT, type RateClockResult } from "./model";

export interface RateClockInputs {
  dff: RateSeries;
  dfedtarl: RateSeries;
  dfedtaru: RateSeries;
  usrec: UsrecPoint[];
  cpi: RateSeries;
  asOfDate: string;
}

/** SPEC.md 4절 전체 알고리즘을 조합해 6절 데이터 모델을 산출한다. */
export function computeRateClockResult(inputs: RateClockInputs): RateClockResult {
  const { dff, dfedtarl, dfedtaru, usrec, cpi, asOfDate } = inputs;

  const { completedCycles, incompleteCycle } = extractPeakTroughPairs(usrec);
  const levelScoreResult = computeLevelScore(dff, completedCycles, incompleteCycle, asOfDate);
  const directionResult = computeDirection(dff, asOfDate);
  const cpiTrend = computeCpiTrend(cpi, asOfDate);
  const cautionFlag = computeCautionFlag(directionResult.direction, cpiTrend);
  const summaryText = generateSummary(
    levelScoreResult.levelScore,
    directionResult.direction,
    directionResult.speedLabel,
    cautionFlag,
  );

  return {
    asOf: asOfDate,
    policyRate: {
      current: directionResult.currentRate,
      targetRangeLower: dfedtarl.valueAt(asOfDate),
      targetRangeUpper: dfedtaru.valueAt(asOfDate),
    },
    levelScore: Math.round(levelScoreResult.levelScore),
    direction: {
      delta6m: directionResult.delta6m,
      direction: directionResult.direction,
      speedLabel: directionResult.speedLabel,
    },
    cpi: {
      yoy: cpi.valueAt(asOfDate),
      trend: cpiTrend,
    },
    cautionFlag,
    cycleContext: { completedCycles, incompleteCycle },
    summaryText,
    disclaimer: DISCLAIMER_TEXT,
  };
}
