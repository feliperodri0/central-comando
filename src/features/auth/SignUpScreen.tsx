import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/ui/Button';

import { EmailField, NewPasswordField } from './AuthFields';
import { useAuth } from './AuthProvider';
import { AuthScreen } from './AuthScreen';
import { isStrongPassword, WEAK_PASSWORD } from './password';
import { useSubmit } from './useSubmit';

export function SignUpScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const { busy, error, setError, submit } = useSubmit();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const create = async () => {
    if (!email.trim() || !password) return setError('Preencha o e-mail e a senha.');
    if (!isStrongPassword(password)) return setError(WEAK_PASSWORD);
    const result = await submit(() => signUp(email, password));
    if (result.ok) router.push('/confirmar');
  };

  return (
    <AuthScreen title="Criar conta" intro="Seus dados ficam só na sua conta." error={error}>
      <EmailField value={email} onChangeText={setEmail} />
      <NewPasswordField label="Senha" value={password} onChangeText={setPassword} />
      <Button label="Criar minha conta" onPress={create} busy={busy} />
      <Button label="Voltar" kind="link" onPress={() => router.back()} />
    </AuthScreen>
  );
}
