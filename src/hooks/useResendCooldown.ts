'use client';

import { useCallback, useEffect, useState } from 'react';

export const RESEND_COOLDOWN_SECONDS = 60;

export function useResendCooldown(initialSeconds = 0) {
  const [cooldownSeconds, setCooldownSeconds] = useState(
    Math.max(0, Math.floor(initialSeconds)),
  );

  const isCoolingDown = cooldownSeconds > 0;

  useEffect(() => {
    if (!isCoolingDown) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [isCoolingDown]);

  const startCooldown = useCallback((seconds = RESEND_COOLDOWN_SECONDS) => {
    setCooldownSeconds(Math.max(0, Math.floor(seconds)));
  }, []);

  const resetCooldown = useCallback(() => {
    setCooldownSeconds(0);
  }, []);

  return {
    cooldownSeconds,
    isCoolingDown,
    startCooldown,
    resetCooldown,
  };
}
