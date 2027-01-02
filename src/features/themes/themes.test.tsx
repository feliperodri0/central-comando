import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Appearance, StyleSheet } from 'react-native';

import { SESSION_KEY } from '@/lib/supabase';
import { createFakeAuthServer } from '@/testing/fakeAuthServer';
import { resetFakeDevice } from '@/testing/fakeDevice';
import { validSession } from '@/testing/savedSession';
import { themes } from '@/theme/tokens';

const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const choose = async (name: string) => fireEvent.press(await screen.findByRole('radio', { name }));
const titleColor = async () => StyleSheet.flatten((await screen.findByText('A FAZER')).props.style).color;

async function openApp() {
  await renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Abrir menu' });
}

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

it('começa em Vinho, seguindo o modo do aparelho', async () => {
  await openApp();
  expect(await titleColor()).toBe(themes.vinho.light.muted);
  await press('Abrir menu');
  await press('Temas');
  expect(await screen.findByRole('radio', { name: 'Vinho', checked: true })).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'Automático', checked: true })).toBeTruthy();
});

it('aplica a escolha na hora e a mantém ao abrir de novo', async () => {
  await openApp();
  await press('Abrir menu');
  await press('Temas');
  await choose('Oceano');
  await choose('Escuro');
  const title = StyleSheet.flatten(screen.getByText('CORES').props.style);
  expect(title.color).toBe(themes.oceano.dark.muted);

  await cleanup();
  await openApp();
  expect(await titleColor()).toBe(themes.oceano.dark.muted);
});

it('ignora uma escolha salva que não existe mais', async () => {
  await AsyncStorage.setItem('appearance', JSON.stringify({ theme: 'antigo', mode: 'outro' }));
  await openApp();
  expect(await titleColor()).toBe(themes.vinho.light.muted);
});

it('leva o modo escolhido às janelas do Android, como o calendário', async () => {
  const native = jest.spyOn(Appearance, 'setColorScheme');
  await openApp();
  await press('Abrir menu');
  await press('Temas');
  await choose('Escuro');
  expect(native).toHaveBeenLastCalledWith('dark');
  await choose('Automático');
  expect(native).toHaveBeenLastCalledWith('auto');
  native.mockRestore();
});
