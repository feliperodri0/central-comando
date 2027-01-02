import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, cleanup, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { SESSION_KEY } from '@/lib/supabase';
import { createFakeAuthServer, SECRET_TEST_PASSWORD } from '@/testing/fakeAuthServer';
import { fakeDevice, resetFakeDevice } from '@/testing/fakeDevice';
import { validSession } from '@/testing/savedSession';

const AT = '2027-01-01T00:00:00Z';
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
let server: ReturnType<typeof createFakeAuthServer>;

async function openApp() {
  await renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Abrir menu' });
}

async function openThemes() {
  await press('Abrir menu');
  await press('Temas');
  await screen.findByText('SECRETO');
}

async function tryPassword(password: string) {
  await fireEvent.changeText(await screen.findByLabelText('Digite a senha para abrir'), password);
  await press('Desbloquear');
}

async function unlock() {
  await openThemes();
  await press('Tema secreto');
  await tryPassword(SECRET_TEST_PASSWORD);
  await screen.findByText('Parabéns!');
}

beforeEach(async () => {
  server = createFakeAuthServer();
  server.install();
  resetFakeDevice();
  fakeDevice.server.edit('topics', { id: 't1', name: 'Rotina', image_key: 'rotina', edited_at: AT });
  await AsyncStorage.clear();
  await AsyncStorage.setItem(SESSION_KEY, validSession('ana@example.com'));
});

afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

it('a senha errada não abre, e a certa mostra os parabéns e aplica o tema', async () => {
  await openApp();
  await openThemes();
  await press('Tema secreto');
  await tryPassword('errada');
  expect(await screen.findByText('Senha incorreta. Tente de novo.')).toBeTruthy();
  await tryPassword(SECRET_TEST_PASSWORD);
  expect(await screen.findByText('Parabéns!')).toBeTruthy();
  await press('Ver o tema');
  expect(await screen.findByRole('button', { name: 'Snoopy', selected: true })).toBeTruthy();
  await press('Fechar');
  expect((await screen.findAllByTestId('image-rotina', { includeHiddenElements: true })).length).toBeGreaterThan(0);
});

it.each([
  ['rate_limited', 'Muitas tentativas. Espere 15 minutos e tente de novo.'],
  ['unavailable', 'Não foi possível conferir a senha agora. Tente mais tarde.'],
])('explica a resposta %s', async (reply, message) => {
  server.replyToUnlock(reply);
  await openApp();
  await openThemes();
  await press('Tema secreto');
  await tryPassword(SECRET_TEST_PASSWORD);
  expect(await screen.findByText(message)).toBeTruthy();
});

it('depois de desbloqueado, abre com o tema e as imagens sem internet', async () => {
  await openApp();
  await unlock();
  await cleanup();
  server.setOnline(false);
  await openApp();
  expect((await screen.findAllByTestId('image-rotina', { includeHiddenElements: true })).length).toBeGreaterThan(0);
});

it('trancar de novo volta ao tema livre e apaga as imagens', async () => {
  await openApp();
  await unlock();
  await press('Ver o tema');
  await press('Trancar o tema secreto de novo');
  expect(await screen.findByText('Trancado. Toque e digite a senha.')).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'Vinho', checked: true })).toBeTruthy();
  expect(server.isUnlocked()).toBe(false);
  expect(fakeDevice.images).toEqual({});
});

it('sem internet, não tranca e avisa', async () => {
  await openApp();
  await unlock();
  await press('Ver o tema');
  server.setOnline(false);
  await press('Trancar o tema secreto de novo');
  expect(await screen.findByText('Sem conexão. Verifique a internet e tente de novo.')).toBeTruthy();
  expect(screen.getByText('Desbloqueado')).toBeTruthy();
});

it('o desbloqueio vale para a conta em outro aparelho, e o bloqueio também', async () => {
  server.setUnlocked(true);
  await openApp();
  await openThemes();
  expect(await screen.findByText('Desbloqueado')).toBeTruthy();
  await cleanup();
  server.setUnlocked(false);
  await openApp();
  await openThemes();
  expect(await screen.findByText('Trancado. Toque e digite a senha.')).toBeTruthy();
});

it('no tema secreto, a pessoa escolhe a imagem do tópico', async () => {
  await openApp();
  await unlock();
  await press('Ver o tema');
  await press('Fechar');
  await press('Novo tópico');
  await fireEvent.changeText(await screen.findByLabelText('Nome do tópico'), 'Faculdade');
  await fireEvent.press(await screen.findByRole('radio', { name: 'Imagem: Estudos' }));
  await press('Salvar');
  await screen.findByRole('button', { name: 'Faculdade: 0 páginas' });
  await waitFor(() =>
    expect(
      fakeDevice.server.requests.some(({ kind, table }) => kind === 'upsert' && table === 'topics'),
    ).toBe(true),
  );
  expect(screen.getAllByTestId('image-estudos', { includeHiddenElements: true }).length).toBeGreaterThan(0);
});

it('com a rede lenta, abre os parabéns sem esperar todas as imagens, que aparecem depois', async () => {
  let arrive = () => {};
  fakeDevice.imagesArrive = new Promise((resolve) => (arrive = resolve));
  await openApp();
  await openThemes();
  await press('Tema secreto');
  await fireEvent.changeText(await screen.findByLabelText('Digite a senha para abrir'), SECRET_TEST_PASSWORD);
  const submitted = press('Desbloquear');
  while (!server.isUnlocked()) await jest.advanceTimersByTimeAsync(10);
  await act(() => jest.advanceTimersByTimeAsync(4_100));
  await submitted;
  expect(await screen.findByText('Parabéns!')).toBeTruthy();
  await press('Ver o tema');
  await press('Fechar');
  expect(screen.queryAllByTestId('image-rotina', { includeHiddenElements: true })).toHaveLength(0);
  arrive();
  expect((await screen.findAllByTestId('image-rotina', { includeHiddenElements: true })).length).toBeGreaterThan(0);
});

it('trancar durante o download não traz as imagens de volta', async () => {
  let arrive = () => {};
  fakeDevice.imagesArrive = new Promise((resolve) => (arrive = resolve));
  server.setUnlocked(true);
  await openApp();
  await openThemes();
  await press('Trancar o tema secreto de novo');
  await screen.findByText('Trancado. Toque e digite a senha.');
  arrive();
  await waitFor(() => expect(fakeDevice.images).toEqual({}));
});

it('sai da conta mesmo se não conseguir apagar as imagens', async () => {
  await openApp();
  await unlock();
  await press('Ver o tema');
  await press('Fechar');
  fakeDevice.imagesCanBeDeleted = false;
  await press('Abrir menu');
  await press('Conta');
  await press('Sair');
  expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();
});
