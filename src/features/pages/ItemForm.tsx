import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useOrganizer } from '@/data/OrganizerProvider';
import { Button } from '@/ui/Button';
import { DateTimeField } from '@/ui/DateTimeField';
import { DeleteButton } from '@/ui/DeleteButton';
import { Field } from '@/ui/Field';
import { FormScreen } from '@/ui/FormScreen';
import { useSaveOnce } from '@/ui/useSaveOnce';

export function ItemForm() {
  const { id, pagina = '' } = useLocalSearchParams<{ id?: string; pagina?: string }>();
  const router = useRouter();
  const { organizer } = useOrganizer();
  const [initial] = useState(() => (id ? organizer.item(id) : null));
  const [title, setTitle] = useState(initial?.title ?? '');
  const [detail, setDetail] = useState(initial?.detail ?? '');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? null);
  const [dueTime, setDueTime] = useState(initial?.dueTime ?? null);
  const [error, setError] = useState<string>();

  const save = useSaveOnce(() => {
    const result = organizer.saveItem({ id, pageId: pagina, title, detail, dueDate, dueTime });
    if (result.ok) router.back();
    else setError(result.message);
    return result.ok;
  });

  const changeDate = (date: string | null) => {
    setDueDate(date);
    if (!date) setDueTime(null);
  };

  return (
    <FormScreen title={id ? 'Editar item' : 'Novo item'} error={error}>
      <Field label="Título" value={title} onChangeText={setTitle} autoFocus={!id} />
      <Field label="Detalhes" value={detail} onChangeText={setDetail} multiline style={{ minHeight: 88, paddingVertical: 10, textAlignVertical: 'top' }} />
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
