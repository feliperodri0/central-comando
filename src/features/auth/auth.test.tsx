import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, cleanup, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { readSavedUser, SESSION_KEY, supabase } from '@/lib/supabase';
import { createFakeAuthServer } from '@/testing/fakeAuthServer';

const EMAIL = 'ana@example.com';
const PASSWORD = 'senha-antiga';

let server: ReturnType<typeof createFakeAuthServer>;

const openApp = () => renderRouter('./src/app', { initialUrl: '/' });
const type = (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function signIn(password = PASSWORD) {
  await screen.findByRole('button', { name: 'Entrar' });
  await type('E-mail', EMAIL);
  await type('Senha', password);
  await press('Entrar');
}

async function signUp(password = PASSWORD) {
  await openApp();
  await press('Criar conta');
  await screen.findByRole('button', { name: 'Criar minha conta' });
  await type('E-mail', `  ${EMAIL.toUpperCase()} `);
  await type('Senha', password);
  await press('Criar minha conta');
}

const NEW_PASSWORD = 'senha-nova-1';

async function askForCode() {
  server.addAccount(EMAIL, PASSWORD);
  await openApp();
  await press('Esqueci minha senha');
  await screen.findByRole('button', { name: 'Enviar código' });
  await type('E-mail', EMAIL);
  await press('Enviar código');
  await screen.findByLabelText('Nova senha');
}

const save = async (code: string, password: string) => {
  await type('Código de 6 dígitos', code);
  await type('Nova senha', password);
  await press('Salvar nova senha');
};

beforeEach(async () => {
  server = createFakeAuthServer();
  server.install();
  await AsyncStorage.clear();
});

afterEach(async () => {
  // The client is shared, so a token refresh left pending would leak into the next test.
  server.setOnline(true);
  await cleanup();
  await jest.advanceTimersByTimeAsync(60_000);
  await supabase.auth.signOut({ scope: 'local' });
  jest.useRealTimers();
});

describe('entrar', () => {
  it('sem conta salva, abre no login', async () => {
    await openApp();
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();
  });

  it('com a senha certa, abre o início', async () => {
    server.addAccount(EMAIL, PASSWORD);
    await openApp();
    await signIn();
    expect(await screen.findByText(EMAIL)).toBeTruthy();
  });

  it('com a senha errada, explica e continua no login', async () => {
    server.addAccount(EMAIL, PASSWORD);
    await openApp();
    await signIn('outra-senha');
    expect(await screen.findByText('E-mail ou senha incorretos.')).toBeTruthy();
    expect(screen.queryByText(EMAIL)).toBeNull();
  });

  it('sem internet, avisa', async () => {
    server.addAccount(EMAIL, PASSWORD);
    server.setOnline(false);
    await openApp();
    await signIn();
    expect(await screen.findByText('Sem conexão. Verifique a internet e tente de novo.')).toBeTruthy();
  });

  it('sair volta ao login', async () => {
    server.addAccount(EMAIL, PASSWORD);
    await openApp();
    await signIn();
    await screen.findByText(EMAIL);
    await press('Sair');
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();
    expect(await AsyncStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('sair funciona sem internet', async () => {
    server.addAccount(EMAIL, PASSWORD);
    await openApp();
    await signIn();
    await screen.findByText(EMAIL);
    server.setOnline(false);
    await press('Sair');
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();
    expect(await AsyncStorage.getItem(SESSION_KEY)).toBeNull();
  });
});

it('uma falha do aparelho não deixa o botão travado', async () => {
  server.addAccount(EMAIL, PASSWORD);
  await openApp();
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disk full'));
  await signIn();
  expect(await screen.findByText('Algo deu errado. Tente de novo.')).toBeTruthy();
  await press('Entrar');
  expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
});

describe('criar conta', () => {
  it('pede o código do e-mail e abre o início', async () => {
    await signUp();
    await screen.findByLabelText('Código de 6 dígitos');
    expect(screen.getByText(new RegExp(EMAIL))).toBeTruthy();
    await type('Código de 6 dígitos', server.codeFor(EMAIL)!);
    await press('Confirmar');
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('recusa um código errado e aceita o reenviado', async () => {
    await signUp();
    await screen.findByLabelText('Código de 6 dígitos');
    await type('Código de 6 dígitos', '000000');
    await press('Confirmar');
    expect(await screen.findByText(/Código incorreto ou vencido/)).toBeTruthy();

    const first = server.codeFor(EMAIL);
    await press('Reenviar código');
    expect(await screen.findByText('Enviamos um novo código.')).toBeTruthy();
    expect(server.codeFor(EMAIL)).not.toBe(first);
    await type('Código de 6 dígitos', server.codeFor(EMAIL)!);
    await press('Confirmar');
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('com um e-mail já cadastrado, orienta a entrar', async () => {
    server.addAccount(EMAIL, 'senha-original');
    await signUp();
    expect(await screen.findByText('Já existe uma conta com este e-mail. Volte e entre ou recupere a senha.')).toBeTruthy();
  });

  it('recusa uma senha curta', async () => {
    await signUp('1234567');
    expect(await screen.findByText('Use uma senha com pelo menos 8 caracteres.')).toBeTruthy();
    expect(server.codeFor(EMAIL)).toBeUndefined();
  });

  it('entrar sem ter confirmado envia outro código', async () => {
    await signUp();
    await screen.findByLabelText('Código de 6 dígitos');
    const first = server.codeFor(EMAIL);
    await press('Voltar');
    await press('Voltar');
    await signIn();
    await screen.findByLabelText('Código de 6 dígitos');
    await waitFor(() => expect(server.codeFor(EMAIL)).not.toBe(first));
  });
});

describe('refazer o cadastro', () => {
  it('vale a última senha escolhida', async () => {
    await signUp('senha-errada');
    await screen.findByLabelText('Código de 6 dígitos');
    await press('Voltar');
    await type('Senha', PASSWORD);
    await press('Criar minha conta');
    await screen.findByLabelText('Código de 6 dígitos');
    await type('Código de 6 dígitos', server.codeFor(EMAIL)!);
    await press('Confirmar');
    await screen.findByText(EMAIL);
    await press('Sair');
    await signIn(PASSWORD);
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
  });
});

describe('rede instável depois do código aceito', () => {
  const OFFLINE = 'Sem conexão. Verifique a internet e tente de novo.';

  it.each(['Confirmar', 'Reenviar código'])('no cadastro, tocar em %s conclui a entrada', async (button) => {
    await signUp();
    await screen.findByLabelText('Código de 6 dígitos');
    await type('Código de 6 dígitos', server.codeFor(EMAIL)!);
    server.loseReply('/user');
    await press('Confirmar');
    await screen.findByText(OFFLINE);
    await press(button);
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('na recuperação, repetir a mesma senha conclui a entrada', async () => {
    await askForCode();
    server.loseReply('/user');
    await save(server.codeFor(EMAIL)!, NEW_PASSWORD);
    await screen.findByText(OFFLINE);
    await press('Salvar nova senha');
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
  });
});

describe('recuperar a senha', () => {
  it('com o código certo, troca a senha e abre o início', async () => {
    await askForCode();
    await save(server.codeFor(EMAIL)!, NEW_PASSWORD);
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
    await press('Sair');
    await signIn(NEW_PASSWORD);
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('com o código errado, explica', async () => {
    await askForCode();
    await save('000000', NEW_PASSWORD);
    expect(await screen.findByText(/Código incorreto ou vencido/)).toBeTruthy();
  });

  it('se a nova senha for recusada, permite tentar outra com o mesmo código', async () => {
    await askForCode();
    const code = server.codeFor(EMAIL)!;
    await save(code, PASSWORD);
    expect(await screen.findByText('A nova senha precisa ser diferente da atual.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull();
    await save(code, NEW_PASSWORD);
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('ao reabrir o app antes de salvar a senha, continua no login', async () => {
    await askForCode();
    await save(server.codeFor(EMAIL)!, PASSWORD);
    await screen.findByText('A nova senha precisa ser diferente da atual.');
    expect(await readSavedUser()).toBeNull();
  });

  it.each([
    ['recusada', PASSWORD],
    ['aceita', NEW_PASSWORD],
  ])('voltar durante a verificação não entra nem trava o login (senha %s)', async (_, password) => {
    await askForCode();
    const resume = server.pause();
    await save(server.codeFor(EMAIL)!, password);
    await press('Voltar');
    await screen.findByRole('button', { name: 'Entrar' });
    await act(async () => {
      resume();
      await jest.advanceTimersByTimeAsync(1000);
    });
    expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull();
    await signIn(PASSWORD);
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('desistir depois do código volta ao login sem entrar', async () => {
    await askForCode();
    await save(server.codeFor(EMAIL)!, PASSWORD);
    await screen.findByText('A nova senha precisa ser diferente da atual.');
    await press('Voltar');
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();
    await waitFor(async () => expect(await AsyncStorage.getItem(SESSION_KEY)).toBeNull());
  });
});
