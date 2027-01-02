import DateTimePicker from '@react-native-community/datetimepicker';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';
import { Button } from './Button';
import { formatDay, fromKeys, toDateKey, toTimeKey } from './dates';

/**
 * Android opens the dialog again whenever its props change, which would undo a choice in progress.
 * It is closed after each use, so the props it was opened with are enough.
 */
const FrozenPicker = memo(DateTimePicker, () => true);

type Props = {
  mode: 'date' | 'time';
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  required?: boolean;
};

export function DateTimeField({ mode, label, value, onChange, required = false }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const isDate = mode === 'date';
  const text = value ? (isDate ? formatDay(value) : value) : 'Escolher';
  const selected = !value ? new Date() : isDate ? fromKeys(value) : fromKeys(toDateKey(new Date()), value);

  return (
    <View style={styles.field}>
      <AppText style={[styles.label, { color: colors.muted }]}>{label}</AppText>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${text}`}
          onPress={() => setOpen(true)}
          style={[styles.value, { borderColor: colors.field, backgroundColor: colors.surface }]}>
          <AppText style={{ color: value ? colors.text : colors.muted }}>{text}</AppText>
        </Pressable>
        {value && !required ? (
          <Button label={`Limpar ${label.toLowerCase()}`} kind="link" onPress={() => onChange(null)} />
        ) : null}
      </View>
      {open ? (
        <FrozenPicker
          testID={`picker-${mode}`}
          mode={mode}
          value={selected}
          is24Hour
          onValueChange={(_, date) => {
            setOpen(false);
            onChange(isDate ? toDateKey(date) : toTimeKey(date));
          }}
          onDismiss={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  label: { fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { flex: 1, minHeight: 48, justifyContent: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
});
