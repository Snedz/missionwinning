'use client';

import { useEffect, useState } from 'react';
import {
  coachApiReachableAfterGateProbe,
  coachApiReachableSync,
  confirmPrivateGateCookie,
  isCoachApiGateProbeRequired,
  isOfflineForCoachApi,
} from '@/lib/coach/coachApiReachable';

/**
 * Client-only — Train "Ask" and session-trainer lines use this before fetch.
 */
export function useCoachApiReachable(): boolean {
  const [reachable, setReachable] = useState(coachApiReachableSync);

  useEffect(() => {
    let probeStale = false;

    const refresh = () => {
      if (isOfflineForCoachApi()) {
        setReachable(false);
        return;
      }
      if (!isCoachApiGateProbeRequired()) {
        setReachable(true);
        return;
      }
      probeStale = false;
      void confirmPrivateGateCookie().then((ok) => {
        if (!probeStale) setReachable(coachApiReachableAfterGateProbe(ok));
      });
    };

    refresh();
    const onOnline = () => refresh();
    const onOffline = () => setReachable(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      probeStale = true;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return reachable;
}