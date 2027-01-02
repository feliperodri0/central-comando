import { useState } from 'react';

import type { Result } from './AuthProvider';

/** Tracks the pending and error states of one form submission at a time. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (action: () => Promise<Result>): Promise<Result> => {
    setBusy(true);
    setError(undefined);
    const result = await action();
    setBusy(false);
    if (!result.ok) setError(result.message);
    return result;
  };

  return { busy, error, setError, submit };
}
