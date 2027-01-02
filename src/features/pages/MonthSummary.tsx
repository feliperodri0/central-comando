import { StyleSheet, View } from 'react-native';

import { formatMoney } from '@/data/money';
import type { Month } from '@/data/organizer';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { formatMonth, shiftMonth } from '@/ui/dates';
import { IconButton } from '@/ui/IconButton';

type Props = { month: string; totals: Month; onChange: (month: string) => void };

export function MonthSummary({ month, totals, onChange }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.summary}>
      <View style={styles.row}>
        <IconButton icon="previous" label="Mês anterior" onPress={() => onChange(shiftMonth(month, -1))} />
        <AppText weight="medium" accessibilityLiveRegion="polite">
          {formatMonth(month)}
        </AppText>
        <IconButton icon="next" label="Próximo mês" onPress={() => onChange(shiftMonth(month, 1))} />
      </View>
      <View style={styles.row}>
        <Total label="Entradas" value={totals.income} color={colors.positive} />
        <Total label="Saídas" value={totals.expense} color={colors.negative} />
      </View>
    </View>
  );
}

function Total({ label, value, color }: { label: string; value: number; color: string }) {
  const { colors } = useTheme();
  return (
    <View accessible style={[styles.total, { backgroundColor: colors.surface }]}>
      <AppText style={[styles.label, { color: colors.muted }]}>{label}</AppText>
      <AppText weight="medium" style={[styles.value, { color }]}>
        {formatMoney(value)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  total: { flex: 1, borderRadius: 16, padding: 14, gap: 2 },
  label: { fontSize: 14 },
  value: { fontSize: 18 },
});
