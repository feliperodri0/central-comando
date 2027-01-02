import { isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';

import { WEAK_PASSWORD } from './password';

export const UNEXPECTED = 'Algo deu errado. Tente de novo.';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  otp_expired: 'Código incorreto ou vencido. Confira o e-mail ou peça outro.',
  user_already_exists: 'Já existe uma conta com este e-mail. Volte e entre ou recupere a senha.',
  email_exists: 'Já existe uma conta com este e-mail. Volte e entre ou recupere a senha.',
  weak_password: WEAK_PASSWORD,
  same_password: 'A nova senha precisa ser diferente da atual.',
  over_email_send_rate_limit: 'Muitos pedidos seguidos. Espere um pouco e tente de novo.',
  over_request_rate_limit: 'Muitos pedidos seguidos. Espere um pouco e tente de novo.',
  email_address_invalid: 'Confira o e-mail digitado.',
  validation_failed: 'Confira os dados digitados.',
};

export function messageFor(error: AuthError): string {
  if (isAuthRetryableFetchError(error)) return 'Sem conexão. Verifique a internet e tente de novo.';
  return MESSAGES[error.code ?? ''] ?? UNEXPECTED;
}
