import { useRef } from 'react';

/** Runs `save` until it succeeds once, so a double tap never saves twice. */
export function useSaveOnce(save: () => boolean): () => void {
  const saved = useRef(false);
  return () => {
    if (!saved.current) saved.current = save();
  };
}
