import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, cleanup, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { SESSION_KEY } from '@/lib/supabase';
import { createFakeAuthServer } from '@/testing/fakeAuthServer';
import { fakeDevice, resetFakeDevice } from '@/testing/fakeDevice';
import { validSession } from '@/testing/savedSession';

const QUESTION = 'Como podemos te chamar?';
const LABEL = 'Seu nome ou apelido';
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const type = async (label: string, value: string) => fireEvent.changeText(await screen.findByLabelText(label), value);
const openApp = () => renderRouter('./src/app', { initialUrl: '/' });
const greeting = (name: string) => screen.findByRole('header', { name: new RegExp(`^(Bom dia|Boa tarde|Boa noite), ${name}$`) });
const nameOnServer = () => fakeDevice.server.row('profiles', 'user-1')?.name;
const profile = (name: string) =>
  fakeDevice.server.edit('profiles', { id: 'user-1', name, edited_at: name ? '2027-01-01T00:00:00Z' : '1970-01-01T00:00:00Z' });

beforeEach(async () => {
  createFakeAuthServer().install();
  resetFakeDevice();
  await AsyncStorage.clear();
  await AsyncStorage.setItem(SESSION_KEY, validSession('ana@example.com'));
});

afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

it('no primeiro uso pergunta o nome, cumprimenta com ele e não pergunta de novo', async () => {
  profile('');
  await openApp();
  await screen.findByText(QUESTION);
  await press('Começar');
  expect(await screen.findByText('Digite seu nome ou apelido.')).toBeTruthy();

  await type(LABEL, 'Maria Clara');
  await press('Começar');
  expect(await greeting('Maria Clara')).toBeTruthy();
  expect(screen.getByText('MARIA')).toBeTruthy();
  await waitFor(() => expect(nameOnServer()).toBe('Maria Clara'));

  await cleanup();
  await openApp();
  expect(await greeting('Maria Clara')).toBeTruthy();
  expect(screen.queryByText(QUESTION)).toBeNull();
});

it('em outro aparelho, usa o nome que já está na conta', async () => {
  profile('Ana');
  await openApp();
  expect(await greeting('Ana')).toBeTruthy();
  expect(screen.queryByText(QUESTION)).toBeNull();
});

it('sem saber ainda se há nome, abre o início sem perguntar', async () => {
  profile('');
  fakeDevice.server.setOnline(false);
  await openApp();
  expect(await screen.findByRole('header', { name: /^(Bom dia|Boa tarde|Boa noite)$/ })).toBeTruthy();
  expect(screen.getByText('CENTRAL')).toBeTruthy();
  await act(async () => fakeDevice.setOnline(true));
  expect(await screen.findByText(QUESTION)).toBeTruthy();
});

it('o nome pode ser trocado em Conta, mesmo sem internet', async () => {
  profile('Ana');
  await openApp();
  await greeting('Ana');
  await act(async () => fakeDevice.server.setOnline(false));
  await press('Abrir menu');
  await press('Conta');
  expect((await screen.findByLabelText(LABEL)).props.value).toBe('Ana');
  await type(LABEL, ' ');
  await press('Salvar nome');
  expect(await screen.findByText('Digite seu nome ou apelido.')).toBeTruthy();
  await type(LABEL, 'Aninha');
  await press('Salvar nome');
  expect(await screen.findByText('Nome salvo.')).toBeTruthy();
  await press('Fechar');
  expect(await greeting('Aninha')).toBeTruthy();
  expect(nameOnServer()).toBe('Ana');
  await act(async () => fakeDevice.setOnline(true));
  await waitFor(() => expect(nameOnServer()).toBe('Aninha'));
});

describe('quando a conta sem nome chega com o app em uso', () => {
  const AT = '2027-01-01T00:00:00Z';
  const blankProfileArrives = async () => {
    profile('');
    await act(async () => fakeDevice.setOnline(true));
  };

  beforeEach(() => {
    fakeDevice.server.edit('topics', { id: 't1', name: 'Rotina', edited_at: AT });
    fakeDevice.server.edit('pages', { id: 'p1', topic_id: 't1', name: 'Meu dia', type: 'lista', edited_at: AT });
  });

  it('pergunta o nome mesmo com uma página aberta', async () => {
    await openApp();
    await press('Rotina: 0 de 0 tarefas feitas');
    await screen.findByRole('button', { name: 'Adicionar item' });
    await blankProfileArrives();
    await type(LABEL, 'Ana');
    await press('Começar');
    expect(await greeting('Ana')).toBeTruthy();
  });

  it('espera a pessoa salvar o que está escrevendo', async () => {
    await openApp();
    await press('Rotina: 0 de 0 tarefas feitas');
    await press('Adicionar item');
    await type('Título', 'Ler');
    await blankProfileArrives();
    expect((await screen.findByLabelText('Título')).props.value).toBe('Ler');
    await press('Salvar');
    expect(await screen.findByText(QUESTION)).toBeTruthy();
    expect([...fakeDevice.server.requests].some(({ kind, table }) => kind === 'upsert' && table === 'items')).toBe(true);
  });
});
