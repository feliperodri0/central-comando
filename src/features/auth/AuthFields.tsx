import { Field } from '@/ui/Field';

type Props = { value: string; onChangeText: (value: string) => void };

export function EmailField(props: Props) {
  return (
    <Field label="E-mail" {...props} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
  );
}

export function NewPasswordField({ label, ...props }: Props & { label: string }) {
  return (
    <Field label={label} hint="Pelo menos 8 caracteres, com maiúscula, minúscula e número" {...props} autoComplete="new-password" secureTextEntry />
  );
}

export const CODE_LENGTH = 6;

export function CodeField({ value, onChangeText }: Props) {
  return (
    <Field
      label="Código de 6 dígitos"
      value={value}
      onChangeText={(text) => onChangeText(text.replace(/\D/g, '').slice(0, CODE_LENGTH))}
      autoComplete="one-time-code"
      keyboardType="number-pad"
    />
  );
}
