import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';

import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';

import { CODE_LENGTH, CodeField } from './AuthFields';
import { useAuth } from './AuthProvider';
import { AuthScreen } from './AuthScreen';
import { useCancelOnLeave } from './useCancelOnLeave';
import { useSubmit } from './useSubmit';

export function ConfirmScreen() {
  const { pendingSignUp, confirmSignUp, resendSignUpCode, cancelCode } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const { busy, error, setError, submit } = useSubmit(pendingSignUp?.notice);
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);

  useCancelOnLeave(cancelCode);

  const confirm = () => {
    if (code.length < CODE_LENGTH) return setError('Digite os 6 números do código.');
    setResent(false);
    submit(() => confirmSignUp(code));
  };

  const resend = async () => {
    setResent(false);
    const result = await submit(resendSignUpCode);
    setResent(result.ok);
  };

  if (!pendingSignUp) return <Redirect href="/entrar" />;
  return (
    <AuthScreen title="Confirme seu e-mail" intro={`Digite o código enviado para ${pendingSignUp.email}.`} error={error}>
      <CodeField value={code} onChangeText={setCode} />
      <Button label="Confirmar" onPress={confirm} busy={busy} />
      {resent ? <AppText accessibilityLiveRegion="polite">Enviamos um novo código.</AppText> : null}
      <Button label="Reenviar código" kind="link" onPress={resend} busy={busy} />
      <AppText style={{ color: colors.muted, fontSize: 14 }}>
        Não chegou? Veja o spam. Se você já tem conta com este e-mail, volte e entre ou recupere a senha.
      </AppText>
      <Button label="Voltar" kind="link" onPress={() => router.back()} />
    </AuthScreen>
  );
}
