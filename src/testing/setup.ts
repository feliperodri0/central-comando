process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'public-key';

jest.mock('@/sync/deviceDatabase', () => ({
  openDeviceDatabase: (accountId: string) => jest.requireActual('@/testing/fakeDevice').databaseFor(accountId),
}));

jest.mock('@/sync/supabaseRemote', () => {
  const actual = jest.requireActual('@/sync/supabaseRemote');
  return { ...actual, createSupabaseRemote: () => jest.requireActual('@/testing/fakeDevice').fakeDevice.remote };
});

jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: true }),
  addNetworkStateListener: (listener: (state: { isConnected: boolean }) => void) => {
    const { fakeDevice } = jest.requireActual('@/testing/fakeDevice');
    fakeDevice.networkListeners.add(listener);
    return { remove: () => fakeDevice.networkListeners.delete(listener) };
  },
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

jest.mock('@/theme/secretImages', () => {
  const { fakeDevice } = jest.requireActual('@/testing/fakeDevice');
  return {
    savedImages: () => ({ ...fakeDevice.images }),
    downloadImages: async (_accountId: string, signal: AbortSignal) => {
      await fakeDevice.imagesArrive;
      if (signal.aborted) return {};
      if (fakeDevice.imagesAvailable) fakeDevice.images = { rotina: 'file:///rotina.jpg', estudos: 'file:///estudos.jpg' };
      return { ...fakeDevice.images };
    },
    deleteImages: () => {
      if (!fakeDevice.imagesCanBeDeleted) throw new Error('could not delete');
      fakeDevice.images = {};
    },
  };
});
