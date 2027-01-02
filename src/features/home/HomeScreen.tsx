import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/AuthProvider';
import { useTheme } from '@/theme/useTheme';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';

export function HomeScreen() {
  const { account, signOut } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [leaving, setLeaving] = useState(false);

  const leave = async () => {
    setLeaving(true);
    await signOut();
    setLeaving(false);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <View style={[styles.hero, { backgroundColor: colors.hero, paddingTop: insets.top + 48 }]}>
        <AppText accessibilityRole="header" weight="light" style={[styles.title, { color: colors.onHero }]}>
          Central de Comando
        </AppText>
        <AppText weight="light" style={{ color: colors.onHero }}>
          Sua vida organizada, no seu ritmo.
        </AppText>
      </View>
      <View style={styles.content}>
        <AppText style={{ color: colors.muted }}>Você entrou como</AppText>
        <AppText weight="medium">{account?.email}</AppText>
        <Button label="Sair" kind="link" onPress={leave} busy={leaving} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { paddingHorizontal: 24, paddingBottom: 32, gap: 8, borderBottomRightRadius: 90 },
  title: { fontSize: 32 },
  content: { padding: 24, gap: 8, alignItems: 'center' },
});
