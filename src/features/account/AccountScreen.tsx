import { Alert, StyleSheet, View } from 'react-native';

import { useOrganizer } from '@/data/OrganizerProvider';
import { useAuth } from '@/features/auth/AuthProvider';
import type { Problem } from '@/sync/sync';
import { useSecretTheme } from '@/theme/SecretThemeProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { FormScreen } from '@/ui/FormScreen';

const KIND = { topics: 'Tópico', pages: 'Página', items: 'Item' } as const;

export function AccountScreen() {
  const { account, signOut } = useAuth();
  const { organizer, sync, status } = useOrganizer();
  const { colors } = useTheme();
  const { forget } = useSecretTheme();
  const { pending, problems, state } = status;

  const leave = async () => {
    sync.clear();
    await forget().catch(() => undefined);
    await signOut();
  };

  const askToLeave = () => {
    if (pending === 0) return leave();
    Alert.alert(
      'Sair sem enviar?',
      `${pending === 1 ? 'Há 1 mudança que ainda não foi enviada' : `Há ${pending} mudanças que ainda não foram enviadas`}. Se você sair agora, isso se perde.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sair e perder', style: 'destructive', onPress: leave },
      ],
    );
  };

  const nameOf = ({ table, id }: Problem) => {
    const label =
      table === 'topics' ? organizer.topic(id)?.name : table === 'pages' ? organizer.page(id)?.name : organizer.item(id)?.title;
    return `${KIND[table]}: ${label ?? 'excluído'}`;
  };

  const summary =
    state === 'syncing'
      ? 'Sincronizando...'
      : pending === 0
        ? state === 'offline'
          ? 'Sem conexão. Nada pendente neste aparelho.'
          : 'Tudo salvo na sua conta.'
        : `${pending === 1 ? '1 mudança pendente' : `${pending} mudanças pendentes`} neste aparelho.`;

  return (
    <FormScreen title="Conta">
      <View>
        <AppText style={{ color: colors.muted }}>Você entrou como</AppText>
        <AppText weight="medium">{account?.email}</AppText>
      </View>
      <AppText accessibilityLiveRegion="polite">{summary}</AppText>
      {problems.length > 0 ? (
        <View style={[styles.problems, { borderColor: colors.negative }]}>
          <AppText style={{ color: colors.negative }}>
            O servidor não aceitou estas mudanças. Edite e salve de novo para reenviar.
          </AppText>
          {problems.map((problem) => (
            <AppText key={`${problem.table}-${problem.id}`}>{nameOf(problem)}</AppText>
          ))}
        </View>
      ) : null}
      <Button label="Sincronizar agora" kind="outline" busy={state === 'syncing'} onPress={() => sync.syncNow()} />
      <Button label="Sair" kind="link" onPress={askToLeave} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  problems: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 6 },
});
