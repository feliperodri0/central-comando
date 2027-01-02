const session = (email: string, token: string, expiresAt: number) =>
  JSON.stringify({
    access_token: token,
    refresh_token: token,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user: { id: 'user-1', email },
  });

export const expiredSession = (email: string) => session(email, 'expired', 1000);
export const validSession = (email: string) => session(email, 'valid', Math.floor(Date.now() / 1000) + 3600);
