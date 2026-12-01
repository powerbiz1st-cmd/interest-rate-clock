import { DISCLAIMER_TEXT } from "@/lib/rate-clock/model";

/** SPEC.md 1.2/10.1절: 모든 화면 하단에 상시 노출되는 면책 문구. */
export function Disclaimer() {
  return <p className="foot-note">{DISCLAIMER_TEXT}</p>;
}
