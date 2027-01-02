import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';

type Props = { label: string; onPress: () => void; busy?: boolean; kind?: 'primary' | 'outline' | 'link' };

export function Button({ label, onPress, busy = false, kind = 'primary' }: Props) {
  const { colors } = useTheme();
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        kind === 'outline' && [styles.outline, { borderColor: colors.accent }],
        primary && [styles.primary, { backgroundColor: colors.accent }],
        (pressed || busy) && styles.dimmed,
      ]}>
      {busy && primary ? (
        <ActivityIndicator color={colors.onButton} />
      ) : (
        <AppText
          weight={primary ? 'medium' : 'regular'}
          style={primary ? [styles.primaryText, { color: colors.onButton }] : { color: colors.accent }}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primary: { minHeight: 50, borderRadius: 25 },
  outline: { minHeight: 48, borderRadius: 24, borderWidth: 1 },
  primaryText: { fontSize: 15, letterSpacing: 2, textTransform: 'uppercase' },
  dimmed: { opacity: 0.7 },
});
