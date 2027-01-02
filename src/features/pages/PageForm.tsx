import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useOrganizer } from '@/data/OrganizerProvider';
import type { PageType } from '@/data/organizer';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { DeleteButton } from '@/ui/DeleteButton';
import { Field } from '@/ui/Field';
import { FormScreen } from '@/ui/FormScreen';
import { useSaveOnce } from '@/ui/useSaveOnce';

const TYPES = [
  { value: 'lista', label: 'Lista de tarefas' },
  { value: 'notas', label: 'Anotações' },
  { value: 'financas', label: 'Finanças' },
  { value: 'posts', label: 'Posts de rede social' },
] as const;

export function PageForm() {
  const { id, topico } = useLocalSearchParams<{ id?: string; topico?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { organizer } = useOrganizer();
  const [initial] = useState(() => (id ? organizer.page(id) : null));
  const [name, setName] = useState(initial?.name ?? '');
  const [topicId, setTopicId] = useState(initial?.topicId ?? topico ?? '');
  const [type, setType] = useState<PageType>(initial?.type ?? 'lista');
  const [error, setError] = useState<string>();
  const typeLocked = id !== undefined && organizer.hasItems(id);

  const save = useSaveOnce(() => {
    const result = organizer.savePage({ id, topicId, name, type });
    if (!result.ok) setError(result.message);
    else if (id) router.back();
    else router.replace({ pathname: '/pagina/[id]', params: { id: result.id } });
    return result.ok;
  });

  return (
    <FormScreen title={id ? 'Editar página' : 'Nova página'} error={error}>
      <Field label="Nome da página" value={name} onChangeText={setName} autoFocus={!id} />
      <Choice
        label="Tópico"
        value={topicId}
        onChange={setTopicId}
        options={organizer.topics().map((topic) => ({ value: topic.id, label: topic.name }))}
      />
      {typeLocked ? (
        <AppText style={{ color: colors.muted }}>O tipo só pode mudar enquanto a página não tem itens.</AppText>
      ) : (
        <Choice label="Tipo de página" value={type} onChange={setType} options={TYPES} />
      )}
      <Button label="Salvar" onPress={save} />
      {id ? (
        <DeleteButton
          confirmation="Toque de novo: apaga a página e seus itens"
          onDelete={() => {
            organizer.deletePage(id);
            router.dismissTo('/');
          }}
        />
      ) : null}
    </FormScreen>
  );
}
