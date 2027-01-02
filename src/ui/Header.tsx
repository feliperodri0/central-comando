import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = { addLabel?: string; onAdd?: () => void };

export function Header({ addLabel, onAdd }: Props) {
  const router = useRouter();
  const { colors, shape } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        { paddingTop: insets.top + 8, backgroundColor: colors.surface, borderBottomColor: colors.line },
        shape.header,
      ]}>
      <IconButton icon="menu" label="Abrir menu" onPress={() => router.push('/menu')} />
      <AppText weight="medium" numberOfLines={1} style={styles.brand}>
        CENTRAL
      </AppText>
      {addLabel && onAdd ? (
        <IconButton icon="add" label={addLabel} onPress={onAdd} kind="filled" />
      ) : (
        <View style={styles.spacer} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  brand: { letterSpacing: 6 },
  spacer: { width: 44 },
});
