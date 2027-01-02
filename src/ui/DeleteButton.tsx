import { useState } from 'react';

import { Button } from './Button';

/** Asks for a second tap, so nothing is deleted by accident. */
export function DeleteButton({ confirmation, onDelete }: { confirmation: string; onDelete: () => void }) {
  const [asked, setAsked] = useState(false);
  return (
    <Button
      kind="outline"
      label={asked ? confirmation : 'Excluir'}
      onPress={() => (asked ? onDelete() : setAsked(true))}
    />
  );
}
