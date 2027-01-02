import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { SESSION_KEY } from '@/lib/supabase';
import { createFakeAuthServer } from '@/testing/fakeAuthServer';
import { expiredSession } from '@/testing/savedSession';

it('abre o início sem internet, mesmo com o acesso vencido, e sai na hora', async () => {
  const server = createFakeAuthServer();
  server.install();
  server.setOnline(false);
  await AsyncStorage.setItem(SESSION_KEY, expiredSession('ana@example.com'));
  await renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Abrir menu' });
  await fireEvent.press(screen.getByRole('button', { name: 'Abrir menu' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Conta' }));

  await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }));
  expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy();
  expect(await AsyncStorage.getItem(SESSION_KEY)).toBeNull();
});
