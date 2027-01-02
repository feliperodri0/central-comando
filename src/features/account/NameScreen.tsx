import { useState } from 'react';

import { useOrganizer } from '@/data/OrganizerProvider';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { Button } from '@/ui/Button';

import { NameField } from './NameField';

/** Shown until the account has a name. Saving one makes the routes move on by themselves. */
export function NameScreen() {
  const { organizer } = useOrganizer();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();

  const save = () => {
    const result = organizer.saveName(name);
    if (!result.ok) setError(result.message);
  };

  return (
    <AuthScreen title="Como podemos te chamar?" intro="O nome aparece na saudação e no topo do app." error={error}>
      <NameField value={name} onChangeText={setName} onSubmitEditing={save} autoFocus />
      <Button label="Começar" onPress={save} />
    </AuthScreen>
  );
}
