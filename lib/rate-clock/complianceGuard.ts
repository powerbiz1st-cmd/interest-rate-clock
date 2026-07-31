/**
 * SPEC.md 1.2절 핵심 원칙(미래 예측 금지) 위반 여부를 검사하기 위한 금지 표현 목록.
 * UI 문구, API 응답, summaryText 등 사용자에게 노출되는 모든 텍스트에 적용한다.
 */
export const FORBIDDEN_PREDICTIVE_PHRASES = [
  "예상",
  "전망",
  "것으로 보입니다",
  "될 것",
  "할 것으로",
  "예측",
] as const;

export function findForbiddenPhrases(text: string): string[] {
  return FORBIDDEN_PREDICTIVE_PHRASES.filter((phrase) => text.includes(phrase));
}
