import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useOrganizer } from '@/data/OrganizerProvider';
import { useSecretTheme } from '@/theme/SecretThemeProvider';
import { Button } from '@/ui/Button';
import { DeleteButton } from '@/ui/DeleteButton';
import { Field } from '@/ui/Field';
import { FormScreen } from '@/ui/FormScreen';
import { useSaveOnce } from '@/ui/useSaveOnce';

import { ImageChoice } from './ImageChoice';

export function TopicForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { organizer } = useOrganizer();
  const [name, setName] = useState(() => (id ? organizer.topic(id)?.name : '') ?? '');
  const [imageKey, setImageKey] = useState(() => (id ? organizer.topic(id)?.imageKey : null) ?? null);
  const { active } = useSecretTheme();
  const [error, setError] = useState<string>();

  const save = useSaveOnce(() => {
    const result = organizer.saveTopic({ id, name, ...(active && { imageKey }) });
    if (result.ok) router.back();
    else setError(result.message);
    return result.ok;
  });

  return (
    <FormScreen title={id ? 'Editar tópico' : 'Novo tópico'} error={error}>
      <Field label="Nome do tópico" value={name} onChangeText={setName} autoFocus={!id} />
      {active ? <ImageChoice value={imageKey} onChange={setImageKey} /> : null}
      <Button label="Salvar" onPress={save} />
      {id ? (
        <DeleteButton
          confirmation="Toque de novo: apaga o tópico e suas páginas"
          onDelete={() => {
            organizer.deleteTopic(id);
            router.back();
          }}
        />
      ) : null}
    </FormScreen>
  );
}
