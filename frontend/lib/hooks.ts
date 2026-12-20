'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/** Gọi `fn` ngay rồi lặp lại mỗi `ms`; dừng khi tab ẩn. Trả về dữ liệu, lỗi và hàm tải lại. */
export function usePoll<T>(fn: () => Promise<T>, ms: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const ref = useRef(fn);
  ref.current = fn;

  const run = useCallback(async () => {
    try {
      setData(await ref.current());
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    run();
    const t = setInterval(() => { if (!document.hidden) run(); }, ms);
    return () => clearInterval(t);
  }, [run, ms]);

  return { data, error, loading, reload: run };
}

export type Online = 'checking' | 'online' | 'offline';
export function useOnline(): Online {
  const { data, error, loading } = usePoll(api.health, 8000);
  if (loading) return 'checking';
  return error || !data ? 'offline' : 'online';
}
