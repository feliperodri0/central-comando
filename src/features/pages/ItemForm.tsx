import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useOrganizer } from '@/data/OrganizerProvider';
import type { PageType } from '@/data/organizer';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { DateTimeField } from '@/ui/DateTimeField';
import { DeleteButton } from '@/ui/DeleteButton';
import { Field } from '@/ui/Field';
import { FormScreen } from '@/ui/FormScreen';
import { useSaveOnce } from '@/ui/useSaveOnce';

import { POST_STATUSES } from './postStatuses';

const WORDING: Record<PageType, { create: string; edit: string; detail: string }> = {
  lista: { create: 'Novo item', edit: 'Editar item', detail: 'Detalhes' },
  notas: { create: 'Nova anotação', edit: 'Editar anotação', detail: 'Texto' },
  posts: { create: 'Novo post', edit: 'Editar post', detail: 'Legenda' },
  financas: { create: 'Novo lançamento', edit: 'Editar lançamento', detail: 'Detalhes' },
};

export function ItemForm() {
  const { id, pagina = '' } = useLocalSearchParams<{ id?: string; pagina?: string }>();
  const router = useRouter();
  const { organizer } = useOrganizer();
  const [initial] = useState(() => (id ? organizer.item(id) : null));
  const type = organizer.page(pagina)?.type ?? 'lista';
  const wording = WORDING[type];
  const [postStatus, setPostStatus] = useState(initial?.postStatus ?? 'ideia');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [detail, setDetail] = useState(initial?.detail ?? '');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? null);
  const [dueTime, setDueTime] = useState(initial?.dueTime ?? null);
  const [error, setError] = useState<string>();

  const save = useSaveOnce(() => {
    const result = organizer.saveItem({ id, pageId: pagina, title, detail, dueDate, dueTime, postStatus });
    if (result.ok) router.back();
    else setError(result.message);
    return result.ok;
  });

  const changeDate = (date: string | null) => {
    setDueDate(date);
    if (!date) setDueTime(null);
  };

  return (
    <FormScreen title={id ? wording.edit : wording.create} error={error}>
      <Field label="Título" value={title} onChangeText={setTitle} autoFocus={!id} />
      <Field
        label={wording.detail}
        value={detail}
        onChangeText={setDetail}
        multiline
        style={{ minHeight: type === 'notas' ? 240 : 88, paddingVertical: 10, textAlignVertical: 'top' }}
      />
      {type === 'posts' ? (
        <Choice label="Situação" value={postStatus} onChange={setPostStatus} options={POST_STATUSES} />
      ) : null}
      <DateTimeField mode="date" label="Data" value={dueDate} onChange={changeDate} />
      {dueDate ? <DateTimeField mode="time" label="Horário" value={dueTime} onChange={setDueTime} /> : null}
      <Button label="Salvar" onPress={save} />
      {id ? (
        <DeleteButton
          confirmation="Toque de novo para excluir"
          onDelete={() => {
            organizer.deleteItem(id);
            router.back();
          }}
        />
      ) : null}
    </FormScreen>
  );
}
