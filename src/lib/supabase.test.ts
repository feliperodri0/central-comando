describe('supabase client', () => {
  const original = {
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  };

  beforeEach(() => jest.resetModules());
  afterEach(() => Object.assign(process.env, original));

  it('creates a client when the env vars are set', () => {
    const { supabase } = jest.requireActual('./supabase');

    expect(typeof supabase.from).toBe('function');
    expect(typeof supabase.auth.getSession).toBe('function');
  });

  it('throws a clear error when the env vars are missing', () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

    expect(() => jest.requireActual('./supabase')).toThrow(/Missing EXPO_PUBLIC_SUPABASE_URL/);
  });
});
