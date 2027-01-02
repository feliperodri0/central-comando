import type { TextInputProps } from 'react-native';

import { NAME_LENGTH } from '@/data/organizer';
import { Field } from '@/ui/Field';

export function NameField(props: TextInputProps) {
  return <Field label="Seu nome ou apelido" maxLength={NAME_LENGTH} autoComplete="given-name" autoCapitalize="words" {...props} />;
}
