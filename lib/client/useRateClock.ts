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

/** 같은 주소는 한 번만 받아 여러 컴포넌트가 함께 쓴다 (홈·차트·한국 화면이 같은 데이터를 여러 번 요청하지 않게) */
const inflight = new Map<string, Promise<unknown>>();

function getJson(url: string): Promise<unknown> {
  if (!inflight.has(url)) {
    const p = fetch(dataUrl(url)).then(async (res) => {
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? `요청 실패 (${res.status})`);
      return body;
    });
    p.catch(() => inflight.delete(url)); // 실패한 요청은 다음에 다시 시도
    inflight.set(url, p);
  }
  return inflight.get(url)!;
}

function useJsonFetch<T>(url: string): FetchState<T> {
  // 결과를 받은 주소와 함께 보관하고, 지금 주소와 다르면 "불러오는 중"으로 본다
  // (effect 안에서 동기적으로 setState하지 않기 위해)
  const [state, setState] = useState<{ url: string | null; data: T | null; error: string | null }>({ url: null, data: null, error: null });

  useEffect(() => {
    let cancelled = false;
    getJson(url)
      .then((body) => {
        if (!cancelled) setState({ url, data: body as T, error: null });
      })
      .catch((err) => {
        if (!cancelled) setState({ url, data: null, error: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  const current = state.url === url;
  return { data: current ? state.data : null, error: current ? state.error : null, loading: !current };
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

export function useKoreaClock(): FetchState<import("@/lib/korea/koreaClock").KoreaSnapshot> {
  return useJsonFetch("/api/rate-clock/korea");
}

export function useAssetStats(): FetchState<import("@/lib/rate-clock/assetStats").AssetStats> {
  return useJsonFetch("/api/rate-clock/assets");
}

export function useIndicators(): FetchState<import("@/lib/rate-clock/indicators").Indicators> {
  return useJsonFetch("/api/rate-clock/indicators");
}
