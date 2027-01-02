import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOrganizer } from '@/data/OrganizerProvider';
import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = { addLabel?: string; onAdd?: () => void; /** The page on screen, highlighted in the menu. */ pageId?: string };

export function Header({ addLabel, onAdd, pageId }: Props) {
  const router = useRouter();
  const { colors, shape } = useTheme();
  const insets = useSafeAreaInsets();
  const firstName = useOrganizer().organizer.profile()?.name.split(/\s+/)[0];
  return (
    <View
      style={[
        styles.header,
        { paddingTop: insets.top + 8, backgroundColor: colors.surface, borderBottomColor: colors.line },
        shape.header,
      ]}>
      <IconButton icon="menu" label="Abrir menu" onPress={() => router.push({ pathname: '/menu', params: pageId ? { pagina: pageId } : {} })} />
      <AppText weight="medium" numberOfLines={1} style={styles.brand}>
        {firstName ? firstName.toUpperCase() : 'CENTRAL'}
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
  brand: { flex: 1, letterSpacing: 6, textAlign: 'center', paddingHorizontal: 8 },
  spacer: { width: 44 },
});
