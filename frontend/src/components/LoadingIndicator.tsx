import { useEffect, useRef, useState } from 'react';

export interface LoadingIndicatorProps {
  label?: string;
  /** Whether loading is currently active. Defaults to true for unconditional mounts. */
  active?: boolean;
  /** Minimum time in milliseconds to keep the indicator visible once shown, preventing flicker. */
  minDurationMs?: number;
}

/** Shared visual and assistive loading status for asynchronous sections. */
export function LoadingIndicator({
  label = 'Loading…',
  active = true,
  minDurationMs = 0,
}: LoadingIndicatorProps) {
  const [visible, setVisible] = useState(active);
  const shownAtRef = useRef<number | null>(active ? Date.now() : null);

  useEffect(() => {
    if (active) {
      if (shownAtRef.current === null) {
        shownAtRef.current = Date.now();
      }
      setVisible(true);
      return;
    }

    if (!visible) {
      shownAtRef.current = null;
      return;
    }

    const elapsed = shownAtRef.current === null ? minDurationMs : Date.now() - shownAtRef.current;
    const remaining = Math.max(0, minDurationMs - elapsed);

    if (remaining === 0) {
      shownAtRef.current = null;
      setVisible(false);
      return;
    }

    const timer = setTimeout(() => {
      shownAtRef.current = null;
      setVisible(false);
    }, remaining);

    return () => clearTimeout(timer);
  }, [active, minDurationMs, visible]);

  if (!visible) return null;

  return (
    <div className="loading-indicator" role="status" aria-live="polite" aria-label={label}>
      <span className="loading-indicator__spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
