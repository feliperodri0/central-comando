import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderRouter, screen } from 'expo-router/testing-library';

import { SESSION_KEY } from '@/lib/supabase';
import { createFakeAuthServer } from '@/testing/fakeAuthServer';
import { expiredSession } from '@/testing/expiredSession';

it('abre o início sem internet, mesmo com o acesso vencido', async () => {
  const server = createFakeAuthServer();
  server.install();
  server.setOnline(false);
  await AsyncStorage.setItem(SESSION_KEY, expiredSession('ana@example.com'));
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(await screen.findByText('ana@example.com')).toBeTruthy();
});
