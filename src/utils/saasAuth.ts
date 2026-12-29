import { useCallback, useRef } from 'react';
import type { SubscriptionLicense } from '../types/saas';

const SAAS_STORAGE_KEY = 'concours_plus_saas_session_v1';

export interface StoredSubscriberSession {
  token: string;
  license: SubscriptionLicense;
}

export function loadStoredSubscriberSession(): StoredSubscriberSession | null {
  try {
    const raw = localStorage.getItem(SAAS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSubscriberSession>;
    if (!parsed || typeof parsed.token !== 'string' || !parsed.license) {
      return null;
    }
    return {
      token: parsed.token,
      license: parsed.license,
    };
  } catch {
    return null;
  }
}

export function saveStoredSubscriberSession(session: StoredSubscriberSession): void {
  try {
    localStorage.setItem(SAAS_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredSubscriberSession(): void {
  try {
    localStorage.removeItem(SAAS_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function isLicenseLocallyValid(license: SubscriptionLicense): boolean {
  if (!license.expiresAtIso) return false;
  const expMs = new Date(license.expiresAtIso).getTime();
  return Number.isFinite(expMs) && expMs > Date.now();
}

export function formatSaasDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatPlanLabel(planMonths: number): string {
  if (planMonths === 0) return 'Essai 7 jours';
  return `${planMonths} mois`;
}

/**
 * Triggers a callback on 3 rapid clicks or taps (works on both desktop and mobile touch).
 * Debounces onSingleClick so clicking on a non-dashboard or immersive header never
 * navigates away or unmounts the button before the 3rd click lands.
 */
export function useTripleClick(
  onTripleClick: () => void,
  onSingleClick?: () => void
) {
  const clickTimestampsRef = useRef<number[]>([]);
  const singleClickTimerRef = useRef<number | null>(null);

  return useCallback(() => {
    const now = Date.now();
    const recent = clickTimestampsRef.current.filter((t) => now - t <= 1400);
    recent.push(now);
    clickTimestampsRef.current = recent;

    if (singleClickTimerRef.current !== null) {
      window.clearTimeout(singleClickTimerRef.current);
      singleClickTimerRef.current = null;
    }

    if (recent.length >= 3) {
      clickTimestampsRef.current = [];
      onTripleClick();
      return;
    }

    if (onSingleClick) {
      singleClickTimerRef.current = window.setTimeout(() => {
        singleClickTimerRef.current = null;
        if (clickTimestampsRef.current.length < 3) {
          onSingleClick();
        }
      }, 300);
    }
  }, [onTripleClick, onSingleClick]);
}

/**
 * Combines a forgiving triple-click/tap (1400ms window) with a 650ms press-and-hold
 * on the Concours+ wordmark so the hidden admin console opens reliably on desktop and mobile.
 */
export function useBrandAdminTrigger(
  onOpenAdmin: () => void,
  onSingleClick?: () => void
) {
  const handleTripleClick = useTripleClick(onOpenAdmin, onSingleClick);
  const pressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const cancelPress = useCallback(() => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }, []);

  const onPointerDown = useCallback(() => {
    longPressFiredRef.current = false;
    cancelPress();
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      longPressFiredRef.current = true;
      onOpenAdmin();
    }, 650);
  }, [cancelPress, onOpenAdmin]);

  const onClick = useCallback(() => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    handleTripleClick();
  }, [handleTripleClick]);

  return {
    onClick,
    onPointerDown,
    onPointerUp: cancelPress,
    onPointerLeave: cancelPress,
    onPointerCancel: cancelPress,
    onContextMenu: (e: { preventDefault: () => void }) => {
      if (longPressFiredRef.current) {
        e.preventDefault();
      }
    },
  };
}

