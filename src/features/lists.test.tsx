import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, cleanup, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { SESSION_KEY } from '@/lib/supabase';
import { createFakeAuthServer } from '@/testing/fakeAuthServer';
import { fakeDevice, resetFakeDevice } from '@/testing/fakeDevice';
import { validSession } from '@/testing/savedSession';
import { formatMonth, shiftMonth, toDateKey } from '@/ui/dates';

const AT = '2027-01-01T00:00:00Z';
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(await button(name));
const type = async (label: string, value: string) => fireEvent.changeText(await screen.findByLabelText(label), value);

async function openApp() {
  await renderRouter('./src/app', { initialUrl: '/' });
  await button('Abrir menu');
}

async function addItem(title: string) {
  await press('Adicionar item');
  await type('Título', title);
  await press('Salvar');
  await button(`Editar ${title}`);
}

beforeEach(async () => {
  createFakeAuthServer().install();
  resetFakeDevice();
  const { server } = fakeDevice;
  server.edit('topics', { id: 't1', name: 'Rotina', edited_at: AT });
  server.edit('pages', { id: 'p1', topic_id: 't1', name: 'Meu dia', type: 'lista', edited_at: AT });
  server.edit('items', { id: 'i1', page_id: 'p1', title: 'Alongamento', edited_at: AT });
  await AsyncStorage.clear();
  await AsyncStorage.setItem(SESSION_KEY, validSession('ana@example.com'));
});

afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

it('mostra o que está na conta e conclui uma tarefa pelo início', async () => {
  await openApp();
  expect(await button('Rotina: 0 de 1 tarefas feitas')).toBeTruthy();
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Concluir Alongamento' }));
  expect(await button('Rotina: 1 de 1 tarefas feitas')).toBeTruthy();
  expect(screen.getByText('Tudo feito por aqui.')).toBeTruthy();
  await waitFor(() => expect(fakeDevice.server.row('items', 'i1')?.done).toBe(true));
});

it('cria tópico, página e item e envia ao servidor', async () => {
  await openApp();
  await press('Novo tópico');
  await type('Nome do tópico', 'Casa');
  await press('Salvar');
  await press('Casa: 0 páginas');
  await type('Nome da página', 'Mercado');
  await press('Salvar');
  expect(await screen.findByText('CASA')).toBeTruthy();
  await addItem('Café');
  expect(screen.getByText('0 de 1 concluída')).toBeTruthy();
  await waitFor(() => expect(fakeDevice.server.requests.some(({ kind, table }) => kind === 'upsert' && table === 'items')).toBe(true));
});

it('sem internet, guarda no aparelho e envia quando a rede volta', async () => {
  await openApp();
  await press('Rotina: 0 de 1 tarefas feitas');
  await act(async () => fakeDevice.server.setOnline(false));
  await addItem('Ler');
  expect(await screen.findByText('1 mudança será enviada quando houver conexão.')).toBeTruthy();
  await act(async () => fakeDevice.setOnline(true));
  await waitFor(() => expect(screen.queryByText(/quando houver conexão/)).toBeNull());
  expect(screen.getByRole('button', { name: 'Editar Ler' })).toBeTruthy();
});

it('edita e exclui um item com confirmação', async () => {
  await openApp();
  await press('Rotina: 0 de 1 tarefas feitas');
  await press('Editar Alongamento');
  await type('Título', 'Alongar');
  await press('Salvar');
  await press('Editar Alongar');
  await press('Excluir');
  expect(fakeDevice.server.row('items', 'i1')?.deleted_at).toBeNull();
  await press('Toque de novo para excluir');
  expect(await screen.findByText('Nada aqui ainda. Comece adicionando o primeiro item.')).toBeTruthy();
  await waitFor(() => expect(fakeDevice.server.row('items', 'i1')?.deleted_at).toEqual(expect.any(String)));
});

it('navega pelo menu e exclui a página', async () => {
  await openApp();
  await press('Abrir menu');
  await press('Meu dia');
  await press('Abrir menu');
  expect(await screen.findByRole('button', { name: 'Meu dia', selected: true })).toBeTruthy();
  await press('Fechar menu');
  await press('Editar página');
  expect(screen.getByText('O tipo só pode mudar enquanto a página não tem itens.')).toBeTruthy();
  await press('Excluir');
  await press('Toque de novo: apaga a página e seus itens');
  expect(await button('Rotina: 0 páginas')).toBeTruthy();
});

it('escreve uma anotação com várias linhas', async () => {
  fakeDevice.server.edit('pages', { id: 'p2', topic_id: 't1', name: 'Ideias', type: 'notas', position: 1, edited_at: AT });
  await openApp();
  await press('Abrir menu');
  await press('Ideias');
  await press('Adicionar item');
  await screen.findByText('Nova anotação');
  await type('Título', 'Viagem');
  await type('Texto', 'Mala\nPassagem');
  await press('Salvar');
  expect(await screen.findByText('Mala\nPassagem')).toBeTruthy();
  expect(screen.getByText('1 anotação')).toBeTruthy();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('muda a situação de um post', async () => {
  fakeDevice.server.edit('pages', { id: 'p2', topic_id: 't1', name: 'Calendário', type: 'posts', position: 1, edited_at: AT });
  await openApp();
  await press('Abrir menu');
  await press('Calendário');
  await press('Adicionar item');
  await screen.findByText('Novo post');
  await type('Título', 'Foto');
  await press('Salvar');
  expect(await screen.findByText('Ideia')).toBeTruthy();
  expect(screen.getByText('1 por publicar')).toBeTruthy();
  await press('Editar Foto');
  await fireEvent.press(await screen.findByRole('radio', { name: 'Publicado' }));
  await press('Salvar');
  expect(await screen.findByText('Publicado')).toBeTruthy();
  expect(screen.getByText('0 por publicar')).toBeTruthy();
});

it('lança uma saída, mostra o saldo do mês e navega entre meses', async () => {
  const today = toDateKey(new Date());
  const month = today.slice(0, 7);
  fakeDevice.server.edit('pages', { id: 'p2', topic_id: 't1', name: 'Contas', type: 'financas', position: 1, edited_at: AT });
  fakeDevice.server.edit('items', {
    id: 'i2', page_id: 'p2', title: 'Salário', due_date: today, amount_cents: 100000, flow: 'entrada', edited_at: AT,
  });
  await openApp();
  await press('Abrir menu');
  await press('Contas');
  await press('Adicionar item');
  await screen.findByText('Novo lançamento');
  await type('Título', 'Mercado');
  await press('Salvar');
  expect(await screen.findByText('Informe um valor, como 45,90.')).toBeTruthy();
  await type('Valor', '45,90');
  await press('Salvar');
  expect(await screen.findByText('- R$ 45,90')).toBeTruthy();
  expect(screen.getByText('Saldo: R$ 954,10')).toBeTruthy();
  expect(screen.getByLabelText('Saída de R$ 45,90')).toBeTruthy();
  expect(screen.getByLabelText('Entrada de R$ 1.000,00')).toBeTruthy();
  await press('Mês anterior');
  expect(await screen.findByText(formatMonth(shiftMonth(month, -1)))).toBeTruthy();
  expect(screen.getByText('Saldo: R$ 0,00')).toBeTruthy();
  await press('Próximo mês');
  expect(await screen.findByText('Mercado')).toBeTruthy();
  await press('Editar Mercado');
  expect((await screen.findByLabelText('Valor')).props.value).toBe('45,90');
});

it('excluir pelo menu o tópico da página aberta volta ao início, sem repeti-lo', async () => {
  await openApp();
  await press('Rotina: 0 de 1 tarefas feitas');
  await press('Abrir menu');
  await press('Editar tópico Rotina');
  await press('Excluir');
  await press('Toque de novo: apaga o tópico e suas páginas');
  expect(await screen.findByText('Crie um tópico para começar.')).toBeTruthy();
  expect(router.canGoBack()).toBe(false);
});

it('dois toques em Salvar criam um item só', async () => {
  await openApp();
  await press('Rotina: 0 de 1 tarefas feitas');
  await press('Adicionar item');
  await type('Título', 'Ler');
  const save = await button('Salvar');
  await act(async () => {
    save.props.onClick?.({ stopPropagation() {} });
    save.props.onClick?.({ stopPropagation() {} });
  });
  expect(await screen.findAllByRole('button', { name: 'Editar Ler' })).toHaveLength(1);
});

it('um mês inválido no endereço mostra o mês atual, e o saldo negativo é dito por extenso', async () => {
  const today = toDateKey(new Date());
  fakeDevice.server.edit('pages', { id: 'p2', topic_id: 't1', name: 'Contas', type: 'financas', position: 1, edited_at: AT });
  fakeDevice.server.edit('items', {
    id: 'i2', page_id: 'p2', title: 'Luz', due_date: today, amount_cents: 9000, flow: 'saida', edited_at: AT,
  });
  await openApp();
  await button('Rotina: saldo do mês negativo, R$ 90,00');
  await act(async () => router.push('/pagina/p2?mes=abc'));
  expect(await screen.findByText(formatMonth(today.slice(0, 7)))).toBeTruthy();
  expect(screen.getByLabelText('Saldo negativo de R$ 90,00')).toBeTruthy();
});

it('avisa quando o título fica vazio', async () => {
  await openApp();
  await press('Rotina: 0 de 1 tarefas feitas');
  await press('Adicionar item');
  await press('Salvar');
  expect(await screen.findByText('Dê um nome antes de salvar.')).toBeTruthy();
});

it('avisa antes de sair com mudanças não enviadas e apaga os dados do aparelho', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await openApp();
  await press('Rotina: 0 de 1 tarefas feitas');
  await act(async () => fakeDevice.server.setOnline(false));
  await addItem('Ler');
  await press('Abrir menu');
  await press('Conta');
  await press('Sair');
  expect(alert).toHaveBeenCalledWith('Sair sem enviar?', expect.stringContaining('Há 1 mudança'), expect.anything());
  expect(await AsyncStorage.getItem(SESSION_KEY)).not.toBeNull();

  const confirm = alert.mock.calls[0][2]?.find(({ text }) => text === 'Sair e perder');
  await act(async () => confirm?.onPress?.());
  expect(await button('Entrar')).toBeTruthy();
  const { databaseFor } = jest.requireActual('@/testing/fakeDevice');
  expect(databaseFor('user-1').all('select id from items')).toEqual([]);
  expect(within(screen.root!).queryByText('Ler')).toBeNull();
});
