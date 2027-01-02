import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';

type Props = { title: string; intro: string; error?: string; children: ReactNode };

export function AuthScreen({ title, intro, error, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={[styles.hero, { backgroundColor: colors.hero, paddingTop: insets.top + 48 }]}>
          <AppText accessibilityRole="header" weight="light" style={[styles.title, { color: colors.onHero }]}>
            {title}
          </AppText>
          <AppText weight="light" style={{ color: colors.onHero }}>
            {intro}
          </AppText>
        </View>
        <View style={styles.form}>
          {error ? (
            <AppText accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: colors.negative }}>
              {error}
            </AppText>
          ) : null}
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { paddingHorizontal: 24, paddingBottom: 32, gap: 8, borderBottomRightRadius: 90 },
  title: { fontSize: 32 },
  form: { padding: 24, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
});
