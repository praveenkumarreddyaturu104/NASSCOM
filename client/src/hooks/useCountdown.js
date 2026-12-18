import { useState, useEffect, useRef } from 'react';

export const useCountdown = (expiresAt, onExpire) => {
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const getRemaining = () => {
    if (!expiresAt) return 0;
    const diffMs = new Date(expiresAt).getTime() - Date.now();
    return Math.max(0, Math.floor(diffMs / 1000));
  };

  const [secondsLeft, setSecondsLeft] = useState(getRemaining);
  const firedRef = useRef(false);

  useEffect(() => {
    firedRef.current = false;
    setSecondsLeft(getRemaining());
    if (!expiresAt) return undefined;

    const timer = setInterval(() => {
      const next = getRemaining();
      setSecondsLeft(next);
      if (next <= 0 && !firedRef.current) {
        firedRef.current = true;
        clearInterval(timer);
        if (onExpireRef.current) onExpireRef.current();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [expiresAt]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return {
    secondsLeft,
    formatted: `${mins}:${secs}`,
    isExpired: Boolean(expiresAt) && secondsLeft <= 0
  };
};

export default useCountdown;
