import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';

import { EmailField } from './AuthFields';
import { normalizeEmail, useAuth } from './AuthProvider';
import { AuthScreen } from './AuthScreen';
import { useSubmit } from './useSubmit';

export function SignInScreen() {
  const { signIn, resendSignUpCode } = useAuth();
  const router = useRouter();
  const { busy, error, setError, submit } = useSubmit();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const enter = async () => {
    if (!email.trim() || !password) return setError('Preencha o e-mail e a senha.');
    const result = await submit(() => signIn(email, password));
    if (!result.ok && result.code === 'email_not_confirmed') {
      setError(undefined);
      await resendSignUpCode(email);
      router.push({ pathname: '/confirmar', params: { email: normalizeEmail(email) } });
    }
  };

  return (
    <AuthScreen title="Boas-vindas" intro="Sua vida organizada, no seu ritmo." error={error}>
      <EmailField value={email} onChangeText={setEmail} />
      <Field label="Senha" value={password} onChangeText={setPassword} autoComplete="current-password" secureTextEntry />
      <Button label="Entrar" onPress={enter} busy={busy} />
      <Button label="Criar conta" kind="link" onPress={() => router.push('/cadastro')} />
      <Button label="Esqueci minha senha" kind="link" onPress={() => router.push('/recuperar')} />
    </AuthScreen>
  );
}
