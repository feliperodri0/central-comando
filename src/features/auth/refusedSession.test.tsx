import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { SESSION_KEY } from '@/lib/supabase';
import { createFakeAuthServer } from '@/testing/fakeAuthServer';
import { expiredSession } from '@/testing/expiredSession';

it('volta ao login quando o servidor recusa o acesso salvo', async () => {
  const server = createFakeAuthServer();
  server.install();
  await AsyncStorage.setItem(SESSION_KEY, expiredSession('ana@example.com'));
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();
  await waitFor(async () => expect(await AsyncStorage.getItem(SESSION_KEY)).toBeNull());
});
