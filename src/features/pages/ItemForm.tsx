import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useOrganizer } from '@/data/OrganizerProvider';
import { parseMoney, toMoneyInput } from '@/data/money';
import type { Flow, PageType } from '@/data/organizer';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { monthOrCurrent, toDateKey } from '@/ui/dates';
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

const FLOWS: readonly { value: Flow; label: string }[] = [
  { value: 'saida', label: 'Saída' },
  { value: 'entrada', label: 'Entrada' },
];

/** A new entry belongs to the month on screen: today when that is the current one, otherwise its first day. */
function firstDate(parameter: string | undefined) {
  const month = monthOrCurrent(parameter);
  const today = toDateKey(new Date());
  return today.startsWith(month) ? today : `${month}-01`;
}

export function ItemForm() {
  const { id, pagina = '', mes } = useLocalSearchParams<{ id?: string; pagina?: string; mes?: string }>();
  const router = useRouter();
  const { organizer } = useOrganizer();
  const [initial] = useState(() => (id ? organizer.item(id) : null));
  const type = organizer.page(pagina)?.type ?? 'lista';
  const wording = WORDING[type];
  const isFinance = type === 'financas';
  const [amount, setAmount] = useState(initial?.amountCents == null ? '' : toMoneyInput(initial.amountCents));
  const [flow, setFlow] = useState<Flow>(initial?.flow ?? 'saida');
  const [postStatus, setPostStatus] = useState(initial?.postStatus ?? 'ideia');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [detail, setDetail] = useState(initial?.detail ?? '');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? (isFinance ? firstDate(mes) : null));
  const [dueTime, setDueTime] = useState(initial?.dueTime ?? null);
  const [error, setError] = useState<string>();

  const save = useSaveOnce(() => {
    const values = { title, detail, dueDate, dueTime, postStatus, amountCents: parseMoney(amount), flow };
    const result = organizer.saveItem({ id, pageId: pagina, ...values });
    if (!result.ok) setError(result.message);
    else if (!isFinance || !dueDate) router.back();
    else router.dismissTo({ pathname: '/pagina/[id]', params: { id: pagina, mes: dueDate.slice(0, 7) } });
    return result.ok;
  });

  const changeDate = (date: string | null) => {
    setDueDate(date);
    if (!date) setDueTime(null);
  };

  return (
    <FormScreen title={id ? wording.edit : wording.create} error={error}>
      <Field label="Título" value={title} onChangeText={setTitle} autoFocus={!id} />
      {isFinance ? (
        <>
          <Choice label="Sentido" value={flow} onChange={setFlow} options={FLOWS} />
          <Field label="Valor" value={amount} onChangeText={setAmount} inputMode="decimal" placeholder="45,90" />
        </>
      ) : null}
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
      <DateTimeField mode="date" label="Data" value={dueDate} onChange={changeDate} required={isFinance} />
      {dueDate && !isFinance ? <DateTimeField mode="time" label="Horário" value={dueTime} onChange={setDueTime} /> : null}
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
