import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useOrganizer } from '@/data/OrganizerProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Checkbox } from '@/ui/Checkbox';
import { formatDue } from '@/ui/dates';
import { Header } from '@/ui/Header';
import { SyncNotice } from '@/ui/SyncNotice';
import { TopicImage } from '@/ui/TopicImage';

import { Hero } from './Hero';

export function HomeScreen() {
  const router = useRouter();
  const { colors, shape } = useTheme();
  const { organizer, status } = useOrganizer();
  const summaries = organizer.summaries();
  const todos = organizer.todos();

  const openTopic = (id: string, firstPageId: string | null) =>
    router.push(
      firstPageId
        ? { pathname: '/pagina/[id]', params: { id: firstPageId } }
        : { pathname: '/editar/pagina', params: { topico: id } },
    );

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <Header addLabel="Novo tópico" onAdd={() => router.push('/editar/topico')} />
      <ScrollView>
        <Hero now={new Date()} name={organizer.profile()?.name} />
        <View style={styles.content}>
          <SyncNotice />
          <View style={styles.section}>
            <AppText accessibilityRole="header" weight="medium" style={[styles.heading, { color: colors.muted }]}>
              RESUMOS
            </AppText>
            {summaries.length === 0 ? (
              <AppText style={{ color: colors.muted }}>
                {status.state === 'syncing' ? 'Buscando seus dados...' : 'Crie um tópico para começar.'}
              </AppText>
            ) : null}
            <View style={styles.grid}>
              {summaries.map(({ id, name, stat, caption, firstPageId, imageKey }) => (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={
                    stat.startsWith('-') ? `${name}: ${caption} negativo, ${stat.slice(1)}` : `${name}: ${stat} ${caption}`
                  }
                  onPress={() => openTopic(id, firstPageId)}
                  style={({ pressed }) => [styles.card, shape.card, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}>
                  <TopicImage imageKey={imageKey} style={styles.image} />
                  <AppText weight="medium" style={[styles.cardName, { color: colors.muted }]}>
                    {name.toUpperCase()}
                  </AppText>
                  <AppText weight="medium" style={[styles.stat, { color: colors.accent }]}>
                    {stat}
                  </AppText>
                  <AppText style={[styles.small, { color: colors.muted }]}>{caption}</AppText>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={styles.section}>
            <AppText accessibilityRole="header" weight="medium" style={[styles.heading, { color: colors.muted }]}>
              A FAZER
            </AppText>
            {todos.length === 0 ? <AppText style={{ color: colors.muted }}>Tudo feito por aqui.</AppText> : null}
            {todos.map((todo) => (
              <View key={todo.id} style={[styles.todo, shape.row, { backgroundColor: colors.surface }]}>
                <Checkbox
                  label={`Concluir ${todo.title}`}
                  checked={todo.done}
                  onChange={(done) => organizer.setDone(todo.id, done)}
                />
                <View style={styles.fill}>
                  <AppText>{todo.title}</AppText>
                  <AppText style={[styles.small, { color: colors.muted }]}>
                    {[formatDue(todo.dueDate, todo.dueTime), todo.pageName].filter(Boolean).join(' · ')}
                  </AppText>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 48, gap: 28 },
  section: { gap: 10 },
  heading: { fontSize: 12, letterSpacing: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    flexGrow: 1,
    flexBasis: '45%',
    alignItems: 'center',
    gap: 4,
  },
  image: { alignSelf: 'stretch', height: 104, marginBottom: 6 },
  cardName: { fontSize: 12, letterSpacing: 2, textAlign: 'center' },
  stat: { fontSize: 22, textAlign: 'center' },
  small: { fontSize: 14 },
  todo: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 16, padding: 6 },
});
