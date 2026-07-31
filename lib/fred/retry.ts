/**
 * SPEC.md 10.2절: FRED API 호출 실패 시 최대 3회 재시도(exponential backoff: 1s, 4s, 16s).
 * delaysMs를 주입할 수 있게 해 테스트에서 실제 대기 없이 검증한다.
 */
export async function fetchWithRetry<T>(
  fn: () => Promise<T>,
  delaysMs: number[] = [1000, 4000, 16000],
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= delaysMs.length; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < delaysMs.length) {
        await sleep(delaysMs[attempt]);
      }
    }
  }

  throw lastError;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
