'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_NOTICE_DURATION_MS = 3_500;

export function useTemporaryNotice(
  resetKey?: string | null,
  durationMs = DEFAULT_NOTICE_DURATION_MS,
) {
  const [notice, setNotice] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearNotice = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setNotice('');
  }, []);

  const showNotice = useCallback(
    (message: string) => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      setNotice(message);
      timerRef.current = setTimeout(() => {
        setNotice('');
        timerRef.current = null;
      }, durationMs);
    },
    [durationMs],
  );

  useEffect(() => {
    clearNotice();
  }, [clearNotice, resetKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return {
    notice,
    setNotice,
    showNotice,
    clearNotice,
  };
}
