import { useEffect, useState } from 'react';

import { msUntilCampusMidnight } from '@/lib/campus-date';

export type Countdown = { hours: number; minutes: number; seconds: number };

function split(ms: number): Countdown {
  const total = Math.ceil(ms / 1000);
  return { hours: Math.floor(total / 3600), minutes: Math.floor((total % 3600) / 60), seconds: total % 60 };
}

export function formatCountdown({ hours, minutes, seconds }: Countdown): string {
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

// Time left until the next campus midnight (when a new vote opens), ticking every second while `active`.
// `onMidnight` runs when the clock passes midnight, e.g. to reload today's vote.
export function useCountdownToCampusMidnight(active: boolean, onMidnight?: () => void): Countdown {
  const [remaining, setRemaining] = useState(() => msUntilCampusMidnight());

  useEffect(() => {
    if (!active) return;
    let previous = msUntilCampusMidnight();
    const timer = setInterval(() => {
      const next = msUntilCampusMidnight();
      if (next > previous) onMidnight?.(); // the countdown jumped back up: midnight has passed
      previous = next;
      setRemaining(next);
    }, 1000);
    return () => clearInterval(timer);
  }, [active, onMidnight]);

  return split(remaining);
}
