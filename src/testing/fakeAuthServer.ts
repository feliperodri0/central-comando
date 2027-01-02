type Account = { id: string; email: string; password: string; confirmed: boolean; code?: { value: string; type: string } };

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const failure = (status: number, code: string) =>
  json(status, { code: status, error_code: code, msg: code });

/** Same rule as `password_requirements` in `supabase/config.jsonc`. */
const isWeak = (password: string) =>
  password.length < 8 || [/[a-z]/, /[A-Z]/, /[0-9]/].some((required) => !required.test(password));

export const SECRET_TEST_PASSWORD = 'senha de teste';

/** In-memory stand-in for the Supabase Auth HTTP API, installed over `fetch`. */
export function createFakeAuthServer() {
  const accounts = new Map<string, Account>();
  const byToken = new Map<string, Account>();
  let online = true;
  let lostReply: string | undefined;
  let paused: Promise<void> = Promise.resolve();
  let sequence = 0;
  let unlocked = false;
  let unlockReply = 'checked';

  const userOf = (account: Account) => ({
    id: account.id,
    email: account.email,
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    identities: [{ id: account.id }],
    created_at: '2027-01-01T00:00:00Z',
  });

  const sessionOf = (account: Account) => {
    const token = `token-${++sequence}`;
    byToken.set(token, account);
    return {
      access_token: token,
      refresh_token: `refresh-${sequence}`,
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: userOf(account),
    };
  };

  const sendCode = (account: Account, type: string) => {
    account.code = { value: String(100000 + ++sequence), type };
  };

  const handle = async (input: RequestInfo | URL, init?: RequestInit) => {
    await paused;
    if (!online) throw new TypeError('Network request failed');
    const reply = await respond(input, init);
    if (new URL(String(input)).pathname.endsWith(lostReply ?? ' ')) {
      lostReply = undefined;
      throw new TypeError('Network request failed');
    }
    return reply;
  };

  const respond = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const route = url.pathname.replace('/auth/v1', '');
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const account = accounts.get(body.email);

    if (route === '/token' && url.searchParams.get('grant_type') === 'password') {
      if (!account || account.password !== body.password) return failure(400, 'invalid_credentials');
      if (!account.confirmed) return failure(400, 'email_not_confirmed');
      return json(200, sessionOf(account));
    }
    if (route === '/token') {
      const owner = byToken.get(String(body.refresh_token).replace('refresh-', 'token-'));
      return owner ? json(200, sessionOf(owner)) : failure(400, 'refresh_token_not_found');
    }
    if (route === '/signup') {
      if (isWeak(body.password)) return failure(422, 'weak_password');
      if (account?.confirmed) return failure(422, 'user_already_exists');
      // Like the real server, a second sign-up keeps the password of the first one.
      const pending = account ?? { id: `user-${++sequence}`, email: body.email, password: body.password, confirmed: false };
      accounts.set(body.email, pending);
      sendCode(pending, 'email');
      return json(200, userOf(pending));
    }
    if (route === '/resend' || route === '/recover') {
      if (account && (route === '/recover' || !account.confirmed)) sendCode(account, route === '/recover' ? 'recovery' : 'email');
      return json(200, {});
    }
    if (route === '/verify') {
      if (!account?.code || account.code.value !== body.token || account.code.type !== body.type) return failure(403, 'otp_expired');
      account.code = undefined;
      account.confirmed = true;
      return json(200, sessionOf(account));
    }
    if (route === '/user' && init?.method === 'PUT') {
      const token = new Headers(init.headers).get('authorization')?.replace('Bearer ', '') ?? '';
      const owner = byToken.get(token);
      if (!owner) return failure(401, 'bad_jwt');
      if (isWeak(body.password)) return failure(422, 'weak_password');
      if (owner.password === body.password) return failure(422, 'same_password');
      owner.password = body.password;
      return json(200, userOf(owner));
    }
    if (route === '/rest/v1/rpc/unlock_secret_theme') {
      if (unlockReply === 'checked' && body.password === SECRET_TEST_PASSWORD) unlocked = true;
      return json(200, unlockReply);
    }
    if (route === '/rest/v1/rpc/lock_secret_theme') {
      unlocked = false;
      return new Response(null, { status: 204 });
    }
    if (route === '/rest/v1/theme_unlocks') return json(200, unlocked ? [{ user_id: 'user-1' }] : []);
    if (route === '/logout') return new Response(null, { status: 204 });
    throw new Error(`Unexpected request: ${init?.method} ${route}`);
  };

  return {
    install: () => {
      globalThis.fetch = handle as typeof fetch;
    },
    addAccount: (email: string, password: string, confirmed = true) => {
      accounts.set(email, { id: `user-${++sequence}`, email, password, confirmed });
    },
    isUnlocked: () => unlocked,
    setUnlocked: (value: boolean) => {
      unlocked = value;
    },
    replyToUnlock: (reply: string) => {
      unlockReply = reply;
    },
    codeFor: (email: string) => accounts.get(email)?.code?.value,
    setOnline: (value: boolean) => {
      online = value;
    },
    /** The next request to this route is processed, but its reply never arrives. */
    loseReply: (route: string) => {
      lostReply = route;
    },
    /** Holds every request until the returned function is called. */
    pause: () => {
      let resume = () => {};
      paused = new Promise((resolve) => {
        resume = resolve;
      });
      return resume;
    },
  };
}
