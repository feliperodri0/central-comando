import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/ui/Button';

import { CODE_LENGTH, CodeField, EmailField, NewPasswordField } from './AuthFields';
import { useAuth } from './AuthProvider';
import { AuthScreen } from './AuthScreen';
import { isStrongPassword, WEAK_PASSWORD } from './password';
import { useCancelOnLeave } from './useCancelOnLeave';
import { useSubmit } from './useSubmit';

export function RecoverScreen() {
  const { requestPasswordReset, resetPassword, cancelCode } = useAuth();
  const router = useRouter();
  const { busy, error, setError, submit } = useSubmit();
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');

  useCancelOnLeave(cancelCode);

  const send = async () => {
    if (!email.trim()) return setError('Preencha o e-mail.');
    const result = await submit(() => requestPasswordReset(email));
    if (result.ok) setSent(true);
  };

  const save = () => {
    if (code.length < CODE_LENGTH) return setError('Digite os 6 números do código.');
    if (!password) return setError('Digite a nova senha.');
    if (!isStrongPassword(password)) return setError(WEAK_PASSWORD);
    submit(() => resetPassword(email, code, password));
  };

  const back = <Button label="Voltar" kind="link" onPress={() => router.back()} />;

  if (!sent) {
    return (
      <AuthScreen title="Recuperar senha" intro="Enviaremos um código para o seu e-mail." error={error}>
        <EmailField value={email} onChangeText={setEmail} />
        <Button label="Enviar código" onPress={send} busy={busy} />
        {back}
      </AuthScreen>
    );
  }
  return (
    <AuthScreen
      title="Nova senha"
      intro={`Se houver uma conta com ${email.trim()}, o código chega em instantes.`}
      error={error}>
      <CodeField value={code} onChangeText={setCode} />
      <NewPasswordField label="Nova senha" value={password} onChangeText={setPassword} />
      <Button label="Salvar nova senha" onPress={save} busy={busy} />
      <Button label="Reenviar código" kind="link" onPress={send} busy={busy} />
      {back}
    </AuthScreen>
  );
}
