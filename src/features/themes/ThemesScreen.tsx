import { Pressable, StyleSheet, View } from 'react-native';

import { useSecretTheme } from '@/theme/SecretThemeProvider';
import { useTheme, type ModeChoice } from '@/theme/ThemeProvider';
import { themes, type ThemeId } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Choice } from '@/ui/Choice';
import { FormScreen } from '@/ui/FormScreen';
import { Icon } from '@/ui/icons';

import { SecretSection } from './SecretSection';

const MODES: readonly { value: ModeChoice; label: string }[] = [
  { value: 'system', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
];

export function ThemesScreen() {
  const { colors, appearance, choose } = useTheme();
  const { active } = useSecretTheme();
  return (
    <FormScreen title="Temas">
      <Choice label="Modo" value={appearance.mode} onChange={(mode) => choose({ mode })} options={MODES} />
      <AppText accessibilityRole="header" weight="medium" style={[styles.heading, { color: colors.muted }]}>
        CORES
      </AppText>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Cores">
        {(Object.keys(themes) as ThemeId[]).map((id) => (
          <ThemeCard key={id} id={id} checked={!active && appearance.theme === id} onPress={() => choose({ theme: id, secret: false })} />
        ))}
      </View>
      <SecretSection />
    </FormScreen>
  );
}

function ThemeCard({ id, checked, onPress }: { id: ThemeId; checked: boolean; onPress: () => void }) {
  const { colors, mode } = useTheme();
  const { name, [mode]: own } = themes[id];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: checked ? colors.accent : colors.line }]}>
      <View style={[styles.swatch, { backgroundColor: own.hero, borderColor: colors.line }]}>
        <View style={[styles.half, { backgroundColor: own.accent }]} />
      </View>
      <AppText style={styles.name}>{name}</AppText>
      {checked ? <Icon name="check" color={colors.accent} size={20} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 12, letterSpacing: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    borderWidth: 2,
    borderRadius: 14,
    paddingHorizontal: 10,
  },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  half: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '50%' },
  name: { flex: 1 },
});
