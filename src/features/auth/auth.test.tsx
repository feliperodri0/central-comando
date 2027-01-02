import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, cleanup, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { readSavedUser, SESSION_KEY, supabase } from '@/lib/supabase';
import { resetFakeDevice } from '@/testing/fakeDevice';
import { createFakeAuthServer } from '@/testing/fakeAuthServer';

const EMAIL = 'ana@example.com';
const PASSWORD = 'Senha-antiga-1';

let server: ReturnType<typeof createFakeAuthServer>;

const openApp = () => renderRouter('./src/app', { initialUrl: '/' });
const type = (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

const atHome = () => screen.findByRole('button', { name: 'Abrir menu' });

async function leave() {
  await press('Abrir menu');
  await screen.findByRole('button', { name: 'Conta' });
  await press('Conta');
  await screen.findByRole('button', { name: 'Sair' });
  await press('Sair');
}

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

const WEAK = 'A senha precisa de pelo menos 8 caracteres, com letra maiúscula, letra minúscula e número.';
const NEW_PASSWORD = 'Senha-nova-1';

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
  resetFakeDevice();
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
    await atHome();
  });

  it('quem já tinha uma senha mais simples continua entrando', async () => {
    server.addAccount(EMAIL, 'senha-antiga');
    await openApp();
    await signIn('senha-antiga');
    await atHome();
  });

  it('com a senha errada, explica e continua no login', async () => {
    server.addAccount(EMAIL, PASSWORD);
    await openApp();
    await signIn('outra-senha');
    expect(await screen.findByText('E-mail ou senha incorretos.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir menu' })).toBeNull();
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
    await atHome();
    await leave();
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();
    expect(await AsyncStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('sair funciona sem internet', async () => {
    server.addAccount(EMAIL, PASSWORD);
    await openApp();
    await signIn();
    await atHome();
    server.setOnline(false);
    await leave();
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
  await atHome();
});

describe('criar conta', () => {
  it('pede o código do e-mail e abre o início', async () => {
    await signUp();
    await screen.findByLabelText('Código de 6 dígitos');
    expect(screen.getByText(new RegExp(EMAIL))).toBeTruthy();
    await type('Código de 6 dígitos', server.codeFor(EMAIL)!);
    await press('Confirmar');
    await atHome();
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
    await atHome();
  });

  it('com um e-mail já cadastrado, orienta a entrar', async () => {
    server.addAccount(EMAIL, 'senha-original');
    await signUp();
    expect(await screen.findByText('Já existe uma conta com este e-mail. Volte e entre ou recupere a senha.')).toBeTruthy();
  });

  it('recusa uma senha fraca e aceita a corrigida', async () => {
    await signUp('senha-fraca-1');
    expect(await screen.findByText(WEAK)).toBeTruthy();
    expect(server.codeFor(EMAIL)).toBeUndefined();
    await type('Senha', PASSWORD);
    await press('Criar minha conta');
    await screen.findByLabelText('Código de 6 dígitos');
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

it('conclui um cadastro antigo, feito com senha mais simples', async () => {
  server.addAccount(EMAIL, 'senha-antiga', false);
  await openApp();
  await signIn('senha-antiga');
  await screen.findByLabelText('Código de 6 dígitos');
  await type('Código de 6 dígitos', server.codeFor(EMAIL)!);
  await press('Confirmar');
  await atHome();
});

describe('refazer o cadastro', () => {
  it('vale a última senha escolhida', async () => {
    await signUp('Senha-errada-1');
    await screen.findByLabelText('Código de 6 dígitos');
    await press('Voltar');
    await type('Senha', PASSWORD);
    await press('Criar minha conta');
    await screen.findByLabelText('Código de 6 dígitos');
    await type('Código de 6 dígitos', server.codeFor(EMAIL)!);
    await press('Confirmar');
    await atHome();
    await leave();
    await signIn(PASSWORD);
    await atHome();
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
    await atHome();
  });

  it('na recuperação, repetir a mesma senha conclui a entrada', async () => {
    await askForCode();
    server.loseReply('/user');
    await save(server.codeFor(EMAIL)!, NEW_PASSWORD);
    await screen.findByText(OFFLINE);
    await press('Salvar nova senha');
    await atHome();
  });
});

describe('recuperar a senha', () => {
  it('com o código certo, troca a senha e abre o início', async () => {
    await askForCode();
    await save(server.codeFor(EMAIL)!, NEW_PASSWORD);
    await atHome();
    await leave();
    await signIn(NEW_PASSWORD);
    await atHome();
  });

  it('recusa uma senha fraca sem gastar o código', async () => {
    await askForCode();
    const code = server.codeFor(EMAIL)!;
    await save(code, 'senha-fraca-1');
    expect(await screen.findByText(WEAK)).toBeTruthy();
    expect(server.codeFor(EMAIL)).toBe(code);
    await save(code, NEW_PASSWORD);
    await atHome();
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
    expect(screen.queryByRole('button', { name: 'Abrir menu' })).toBeNull();
    await save(code, NEW_PASSWORD);
    await atHome();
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
    expect(screen.queryByRole('button', { name: 'Abrir menu' })).toBeNull();
    await signIn(PASSWORD);
    await atHome();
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
