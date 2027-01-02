import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';

type Props = TextInputProps & { label: string; hint?: string };

export function Field({ label, hint, style, ...props }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <AppText style={[styles.label, { color: colors.muted }]}>{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.muted}
        {...props}
        style={[
          styles.input,
          { color: colors.text, backgroundColor: colors.surface, borderColor: colors.field },
          style,
        ]}
      />
      {hint ? <AppText style={[styles.label, { color: colors.muted }]}>{hint}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  label: { fontSize: 14 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 16, fontFamily: fonts.regular },
});
