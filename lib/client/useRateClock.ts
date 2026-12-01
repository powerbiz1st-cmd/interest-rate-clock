"use client";

import { useEffect, useState } from "react";
import type { CachedRateClockResult } from "@/lib/rate-clock/model";
import type { HistoryRange, HistoryResponse } from "@/lib/rate-clock/history";
import type { CycleRecord } from "@/lib/rate-clock/cycleHistory";
import { dataUrl } from "./dataSource";

interface FetchState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

function useJsonFetch<T>(url: string): FetchState<T> {
  const [state, setState] = useState<FetchState<T>>({ data: null, error: null, loading: true });

  useEffect(() => {
    let cancelled = false;
    setState({ data: null, error: null, loading: true });

    fetch(dataUrl(url))
      .then(async (res) => {
        const body = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setState({ data: null, error: body.error ?? `요청 실패 (${res.status})`, loading: false });
          return;
        }
        setState({ data: body as T, error: null, loading: false });
      })
      .catch((err) => {
        if (cancelled) return;
        setState({ data: null, error: err instanceof Error ? err.message : String(err), loading: false });
      });

    return () => {
      cancelled = true;
    };
  }, [url]);

  return state;
}

export function useRateClock(): FetchState<CachedRateClockResult> {
  return useJsonFetch<CachedRateClockResult>("/api/rate-clock");
}

export function useRateClockHistory(range: HistoryRange): FetchState<HistoryResponse> {
  return useJsonFetch<HistoryResponse>(`/api/rate-clock/history?range=${range}`);
}

/** 1982년 이후 끝난 경기 사이클 기록 */
export function useRateClockCycles(): FetchState<{ cycles: CycleRecord[] }> {
  return useJsonFetch<{ cycles: CycleRecord[] }>("/api/rate-clock/cycles");
}
