import { useRef, useState } from 'react';

import type { Result } from './AuthProvider';
import { UNEXPECTED } from './messages';

/** Tracks the pending and error states of one form submission at a time. */
export function useSubmit(initialError?: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const running = useRef(false);

  const submit = async (action: () => Promise<Result>): Promise<Result> => {
    // State only changes on the next render, too late to stop a second tap.
    if (running.current) return { ok: false, code: 'busy', message: '' };
    running.current = true;
    setBusy(true);
    setError(undefined);
    let result: Result;
    try {
      result = await action();
    } catch (cause) {
      console.warn('Auth request failed', cause);
      result = { ok: false, message: UNEXPECTED };
    }
    running.current = false;
    setBusy(false);
    if (!result.ok) setError(result.message || undefined);
    return result;
  };

  return { busy, error, setError, submit };
}
