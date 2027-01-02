import { useEffect, useRef } from 'react';

/** Runs `cancel` when the screen is removed, including through Android's back button. */
export function useCancelOnLeave(cancel: () => void) {
  const latest = useRef(cancel);
  useEffect(() => {
    latest.current = cancel;
  }, [cancel]);
  useEffect(() => () => latest.current(), []);
}
