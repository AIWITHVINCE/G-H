"use client";

import { useCallback, useEffect, useState } from "react";

import { ApiError, apiGet } from "@/lib/api-client";

interface ResourceResult<T> {
  path: string;
  refreshCount: number;
  data: T | null;
  error: string | null;
  errorStatus: number | null;
}

export function useApiResource<T>(path: string, refreshIntervalMs?: number) {
  const [refreshCount, setRefreshCount] = useState(0);
  const [result, setResult] = useState<ResourceResult<T>>({
    path: "",
    refreshCount: -1,
    data: null,
    error: null,
    errorStatus: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    apiGet<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ path, refreshCount, data, error: null, errorStatus: null });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({
            path,
            refreshCount,
            data: null,
            error: error instanceof Error ? error.message : "The request could not be completed.",
            errorStatus: error instanceof ApiError ? error.status : null,
          });
        }
      });

    return () => controller.abort();
  }, [path, refreshCount]);

  useEffect(() => {
    if (refreshIntervalMs === undefined) {
      return;
    }
    const timerId = window.setInterval(() => {
      setRefreshCount((count) => count + 1);
    }, refreshIntervalMs);
    return () => window.clearInterval(timerId);
  }, [path, refreshIntervalMs]);

  const retry = useCallback(() => {
    setRefreshCount((count) => count + 1);
  }, []);
  const isCurrentResult =
    result.path === path && result.refreshCount === refreshCount;

  return {
    data: isCurrentResult ? result.data : null,
    error: isCurrentResult ? result.error : null,
    errorStatus: isCurrentResult ? result.errorStatus : null,
    isLoading: !isCurrentResult,
    retry,
  };
}
