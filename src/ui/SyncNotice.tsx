import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useOrganizer } from '@/data/OrganizerProvider';
import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';
import { Button } from './Button';

/** Stays hidden while everything is saved on the server. */
export function SyncNotice() {
  const router = useRouter();
  const { colors } = useTheme();
  const { status } = useOrganizer();
  const { pending, problems, state } = status;

  if (problems.length > 0) {
    return (
      <View style={[styles.notice, { borderColor: colors.negative }]}>
        <AppText style={{ color: colors.negative }}>
          {problems.length === 1 ? '1 mudança não foi aceita.' : `${problems.length} mudanças não foram aceitas.`} O que
          você escreveu continua neste aparelho.
        </AppText>
        <Button label="Ver o que aconteceu" kind="link" onPress={() => router.push('/conta')} />
      </View>
    );
  }
  if (state !== 'offline' || pending === 0) return null;
  return (
    <AppText accessibilityLiveRegion="polite" style={{ color: colors.muted, textAlign: 'center' }}>
      {pending === 1 ? '1 mudança será enviada' : `${pending} mudanças serão enviadas`} quando houver conexão.
    </AppText>
  );
}

const styles = StyleSheet.create({
  notice: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 4 },
});
