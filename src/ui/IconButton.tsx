import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Icon, type IconName } from './icons';

type Props = { icon: IconName; label: string; onPress: () => void; kind?: 'plain' | 'filled'; color?: string };

export function IconButton({ icon, label, onPress, kind = 'plain', color }: Props) {
  const { colors } = useTheme();
  const filled = kind === 'filled';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        filled && { backgroundColor: colors.accent },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} color={color ?? (filled ? colors.onButton : colors.text)} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
