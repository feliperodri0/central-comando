export const expiredSession = (email: string) =>
  JSON.stringify({
    access_token: 'expired',
    refresh_token: 'expired',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: 1000,
    user: { id: 'user-1', email },
  });
