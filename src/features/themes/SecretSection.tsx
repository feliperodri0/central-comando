import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';

import { useSecretTheme } from '@/theme/SecretThemeProvider';
import type { UnlockResult } from '@/theme/secretUnlock';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Icon } from '@/ui/icons';
import { TopicImage } from '@/ui/TopicImage';

const ERRORS: Record<Exclude<UnlockResult, 'unlocked'>, string> = {
  wrong: 'Senha incorreta. Tente de novo.',
  rate_limited: 'Muitas tentativas. Espere 15 minutos e tente de novo.',
  unavailable: 'Não foi possível conferir a senha agora. Tente mais tarde.',
  offline: 'Sem conexão. Verifique a internet e tente de novo.',
};

const CONFETTI = ['#F6C945', '#C2302A', '#4A90C8', '#F6C945', '#C2302A'];

export function SecretSection() {
  const { colors, choose } = useTheme();
  const { unlocked, active, lock } = useSecretTheme();
  const [dialog, setDialog] = useState<'password' | 'congratulations' | null>(null);
  const [locking, setLocking] = useState(false);
  const [error, setError] = useState<string>();

  const relock = async () => {
    if (locking) return;
    setLocking(true);
    setError(undefined);
    const done = await lock().catch(() => false);
    setLocking(false);
    if (!done) setError(ERRORS.offline);
  };

  return (
    <View style={styles.section}>
      <AppText accessibilityRole="header" weight="medium" style={[styles.heading, { color: colors.muted }]}>
        SECRETO
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unlocked ? 'Snoopy' : 'Tema secreto'}
        accessibilityState={{ selected: active }}
        onPress={() => (unlocked ? choose({ secret: true }) : setDialog('password'))}
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: active || !unlocked ? colors.accent : colors.line },
          !unlocked && styles.dashed,
        ]}>
        <Padlock open={unlocked} />
        <View style={styles.fill}>
          <AppText weight="medium">{unlocked ? 'Snoopy' : 'Tema secreto'}</AppText>
          <AppText style={[styles.small, { color: colors.muted }]}>
            {unlocked ? 'Desbloqueado' : 'Trancado. Toque e digite a senha.'}
          </AppText>
        </View>
        {active ? <Icon name="check" color={colors.accent} size={20} /> : null}
      </Pressable>
      {error ? (
        <AppText accessibilityRole="alert" style={{ color: colors.negative }}>
          {error}
        </AppText>
      ) : null}
      {unlocked ? <Button label="Trancar o tema secreto de novo" kind="link" busy={locking} onPress={relock} /> : null}
      {dialog === 'password' ? (
        <PasswordDialog onClose={() => setDialog(null)} onUnlock={() => setDialog('congratulations')} />
      ) : null}
      {dialog === 'congratulations' ? <Congratulations onClose={() => setDialog(null)} /> : null}
    </View>
  );
}

function PasswordDialog({ onClose, onUnlock }: { onClose: () => void; onUnlock: () => void }) {
  const { colors } = useTheme();
  const { unlock } = useSecretTheme();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy || !password.trim()) return;
    setBusy(true);
    setError(undefined);
    const result = await unlock(password.trim()).catch((): UnlockResult => 'unavailable');
    setBusy(false);
    if (result === 'unlocked') return onUnlock();
    setPassword('');
    setError(ERRORS[result]);
  };

  return (
    <Dialog onClose={onClose}>
      <View style={styles.title}>
        <Padlock open={false} />
        <AppText accessibilityRole="header" weight="medium" style={styles.titleText}>
          Tema secreto
        </AppText>
      </View>
      <Field
        label="Digite a senha para abrir"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="off"
        autoFocus
      />
      {error ? (
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: colors.negative }}>
          {error}
        </AppText>
      ) : null}
      <Button label="Desbloquear" busy={busy} onPress={submit} />
      <Button label="Cancelar" kind="link" onPress={onClose} />
    </Dialog>
  );
}

function Congratulations({ onClose }: { onClose: () => void }) {
  return (
    <Dialog onClose={onClose}>
      <View style={styles.center}>
        <View style={styles.confetti}>
          {CONFETTI.map((color, index) => (
            <View key={index} style={[styles.dot, { backgroundColor: color, marginTop: index % 2 ? 0 : 10 }]} />
          ))}
        </View>
        <TopicImage imageKey="financas" style={styles.picture} />
        <AppText accessibilityRole="header" weight="medium" style={styles.congratulations}>
          Parabéns!
        </AppText>
        <AppText style={styles.centerText}>Você desbloqueou o tema do Snoopy.</AppText>
      </View>
      <Button label="Ver o tema" onPress={onClose} />
    </Dialog>
  );
}

function Dialog({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View
          accessibilityViewIsModal
          style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.accent }]}>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const Padlock = ({ open }: { open: boolean }) => (
  <View style={styles.padlock}>
    <Icon name={open ? 'unlocked' : 'locked'} color="#F6C945" />
  </View>
);

const styles = StyleSheet.create({
  section: { gap: 8 },
  heading: { fontSize: 12, letterSpacing: 3 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderWidth: 2, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 12 },
  dashed: { borderStyle: 'dashed' },
  fill: { flex: 1 },
  small: { fontSize: 14 },
  padlock: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1F1F24' },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(10, 8, 12, 0.65)' },
  dialog: { width: '100%', maxWidth: 340, borderWidth: 2, borderRadius: 24, padding: 20, gap: 14 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleText: { fontSize: 22, flexShrink: 1 },
  center: { alignItems: 'center', gap: 12 },
  confetti: { flexDirection: 'row', gap: 16 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  picture: { width: 160, height: 140 },
  congratulations: { fontSize: 26 },
  centerText: { textAlign: 'center' },
});
