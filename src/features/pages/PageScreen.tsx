import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOrganizer } from '@/data/OrganizerProvider';
import { formatMoney } from '@/data/money';
import type { ItemView, PageType } from '@/data/organizer';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Checkbox } from '@/ui/Checkbox';
import { formatDue, toDateKey } from '@/ui/dates';
import { Header } from '@/ui/Header';
import { IconButton } from '@/ui/IconButton';
import { SyncNotice } from '@/ui/SyncNotice';
import { TopicImage } from '@/ui/TopicImage';

import { MonthSummary } from './MonthSummary';
import { POST_STATUSES } from './postStatuses';

export function PageScreen() {
  const { id, mes } = useLocalSearchParams<{ id: string; mes?: string }>();
  const router = useRouter();
  const { colors, shape } = useTheme();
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

  const month = mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? mes : toDateKey(new Date()).slice(0, 7);
  const totals = page.type === 'financas' ? organizer.month(id, month) : null;
  const items = totals?.entries ?? organizer.items(id);
  const isList = page.type === 'lista';
  const addItem = () =>
    router.push({ pathname: '/editar/item', params: totals ? { pagina: id, mes: month } : { pagina: id } });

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
            <View style={[styles.hero, shape.hero, { backgroundColor: colors.hero }]}>
              <View style={styles.heroText}>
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
              <AppText
                weight="light"
                accessibilityLabel={
                  totals && totals.balance < 0 ? `Saldo negativo de ${formatMoney(-totals.balance)}` : undefined
                }
                style={{ color: colors.onHero }}>
                {totals ? `Saldo: ${formatMoney(totals.balance)}` : summarize(page.type, items)}
              </AppText>
              </View>
              <TopicImage imageKey={organizer.topic(page.topicId)?.imageKey ?? null} style={styles.image} />
            </View>
            <View style={styles.side}>
              <SyncNotice />
              {totals ? (
                <MonthSummary month={month} totals={totals} onChange={(mes) => router.setParams({ mes })} />
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          <AppText style={[styles.empty, { color: colors.muted }]}>
            {totals ? 'Nenhum lançamento neste mês.' : 'Nada aqui ainda. Comece adicionando o primeiro item.'}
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

function summarize(type: PageType, items: ItemView[]): string {
  const total = items.length;
  if (type === 'lista') {
    return `${items.filter((item) => item.done).length} de ${total} ${total === 1 ? 'concluída' : 'concluídas'}`;
  }
  if (type === 'posts') return `${items.filter((item) => item.postStatus !== 'publicado').length} por publicar`;
  return `${total} ${total === 1 ? 'anotação' : 'anotações'}`;
}

const Gap = () => <View style={styles.gap} />;

type RowProps = { item: ItemView; checkable: boolean; onToggle: (done: boolean) => void; onEdit: () => void };

function Row({ item, checkable, onToggle, onEdit }: RowProps) {
  const { colors, shape } = useTheme();
  const finished = checkable && item.done;
  const due = formatDue(item.dueDate, item.dueTime);
  const status = POST_STATUSES.find(({ value }) => value === item.postStatus)?.label;
  return (
    <View style={[styles.item, shape.row, { backgroundColor: colors.surface }]}>
      {checkable ? <Checkbox label={`Concluir ${item.title}`} checked={item.done} onChange={onToggle} /> : null}
      <View style={styles.itemText}>
        <AppText style={finished ? { textDecorationLine: 'line-through', color: colors.muted } : undefined}>
          {item.title}
        </AppText>
        {due ? <AppText style={[styles.small, { color: colors.muted }]}>{due}</AppText> : null}
        {item.detail ? <AppText style={[styles.small, { color: colors.muted }]}>{item.detail}</AppText> : null}
        {status ? (
          <View style={[styles.status, { backgroundColor: colors.selected }]}>
            <AppText weight="medium" style={[styles.statusText, { color: colors.accent }]}>
              {status}
            </AppText>
          </View>
        ) : null}
      </View>
      {item.amountCents !== null ? (
        <AppText
          accessibilityLabel={`${item.flow === 'entrada' ? 'Entrada' : 'Saída'} de ${formatMoney(item.amountCents)}`}
          style={{ color: item.flow === 'entrada' ? colors.positive : colors.negative }}>
          {`${item.flow === 'entrada' ? '+' : '-'} ${formatMoney(item.amountCents)}`}
        </AppText>
      ) : null}
      <IconButton icon="edit" label={`Editar ${item.title}`} color={colors.accent} onPress={onEdit} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { gap: 16, paddingBottom: 16 },
  hero: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24, flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroText: { flex: 1 },
  image: { width: 108, height: 108 },
  topic: { fontSize: 12, letterSpacing: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 30, flexShrink: 1 },
  side: { paddingHorizontal: 16, gap: 16 },
  empty: { textAlign: 'center', paddingHorizontal: 24 },
  footer: { padding: 16 },
  gap: { height: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, padding: 8, marginHorizontal: 16 },
  itemText: { flex: 1, paddingLeft: 4 },
  small: { fontSize: 14 },
  status: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 2, marginTop: 4 },
  statusText: { fontSize: 13 },
});
