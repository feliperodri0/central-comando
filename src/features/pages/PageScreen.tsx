import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOrganizer } from '@/data/OrganizerProvider';
import type { ItemView } from '@/data/organizer';
import { useTheme } from '@/theme/useTheme';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Checkbox } from '@/ui/Checkbox';
import { formatDue } from '@/ui/dates';
import { Header } from '@/ui/Header';
import { IconButton } from '@/ui/IconButton';
import { SyncNotice } from '@/ui/SyncNotice';

export function PageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { organizer } = useOrganizer();
  const page = organizer.page(id);

  const exists = page !== null;
  // The page may be deleted here or on another device while it is open.
  useFocusEffect(
    useCallback(() => {
      if (!exists) router.dismissTo('/');
    }, [exists, router]),
  );
  if (!page) return null;

  const items = organizer.items(id);
  const isList = page.type === 'lista';
  const done = items.filter((item) => item.done).length;
  const summary = isList
    ? `${done} de ${items.length} ${items.length === 1 ? 'concluída' : 'concluídas'}`
    : `${items.length} ${items.length === 1 ? 'anotação' : 'anotações'}`;
  const addItem = () => router.push({ pathname: '/editar/item', params: { pagina: id } });

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <Header addLabel="Adicionar item" onAdd={addItem} pageId={id} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        ItemSeparatorComponent={Gap}
        ListHeaderComponent={
          <View style={styles.top}>
            <View style={[styles.hero, { backgroundColor: colors.hero }]}>
              <AppText style={[styles.topic, { color: colors.onHero }]}>{page.topicName.toUpperCase()}</AppText>
              <View style={styles.row}>
                <AppText accessibilityRole="header" weight="light" style={[styles.title, { color: colors.onHero }]}>
                  {page.name}
                </AppText>
                <IconButton
                  icon="edit"
                  label="Editar página"
                  color={colors.onHero}
                  onPress={() => router.push({ pathname: '/editar/pagina', params: { id } })}
                />
              </View>
              <AppText weight="light" style={{ color: colors.onHero }}>
                {summary}
              </AppText>
            </View>
            <View style={styles.side}>
              <SyncNotice />
            </View>
          </View>
        }
        ListEmptyComponent={
          <AppText style={[styles.empty, { color: colors.muted }]}>
            Nada aqui ainda. Comece adicionando o primeiro item.
          </AppText>
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <Button label="Adicionar novo item" kind="outline" onPress={addItem} />
          </View>
        }
        renderItem={({ item }) => (
          <Row
            item={item}
            checkable={isList}
            onToggle={(value) => organizer.setDone(item.id, value)}
            onEdit={() => router.push({ pathname: '/editar/item', params: { id: item.id, pagina: page.id } })}
          />
        )}
      />
    </View>
  );
}

const Gap = () => <View style={styles.gap} />;

type RowProps = { item: ItemView; checkable: boolean; onToggle: (done: boolean) => void; onEdit: () => void };

function Row({ item, checkable, onToggle, onEdit }: RowProps) {
  const { colors } = useTheme();
  const finished = checkable && item.done;
  const meta = [formatDue(item.dueDate, item.dueTime), item.detail].filter(Boolean).join(' · ');
  return (
    <View style={[styles.item, { backgroundColor: colors.surface }]}>
      {checkable ? <Checkbox label={`Concluir ${item.title}`} checked={item.done} onChange={onToggle} /> : null}
      <View style={styles.itemText}>
        <AppText style={finished ? { textDecorationLine: 'line-through', color: colors.muted } : undefined}>
          {item.title}
        </AppText>
        {meta ? <AppText style={[styles.small, { color: colors.muted }]}>{meta}</AppText> : null}
      </View>
      <IconButton icon="edit" label={`Editar ${item.title}`} color={colors.accent} onPress={onEdit} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { gap: 16, paddingBottom: 16 },
  hero: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24, borderBottomRightRadius: 90 },
  topic: { fontSize: 12, letterSpacing: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 30, flexShrink: 1 },
  side: { paddingHorizontal: 16 },
  empty: { textAlign: 'center', paddingHorizontal: 24 },
  footer: { padding: 16 },
  gap: { height: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, padding: 8, marginHorizontal: 16 },
  itemText: { flex: 1, paddingLeft: 4 },
  small: { fontSize: 14 },
});
