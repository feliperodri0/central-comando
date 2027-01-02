import { Pressable, StyleSheet, View } from 'react-native';

import { IMAGE_KEYS, type ImageKey } from '@/theme/imageKeys';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { TopicImage } from '@/ui/TopicImage';

const NAMES: Record<ImageKey, string> = {
  rotina: 'Rotina',
  estudos: 'Estudos',
  criancas: 'Crianças',
  financas: 'Finanças',
  'rede-social': 'Rede social',
};

type Props = { value: string | null; onChange: (value: string | null) => void };

export function ImageChoice({ value, onChange }: Props) {
  const { colors } = useTheme();
  const option = (key: ImageKey | null, label: string) => {
    const checked = value === key;
    return (
      <Pressable
        key={label}
        accessibilityRole="radio"
        accessibilityLabel={`Imagem: ${label}`}
        accessibilityState={{ checked }}
        onPress={() => onChange(key)}
        style={[styles.option, { borderColor: checked ? colors.accent : 'transparent' }]}>
        <TopicImage imageKey={key} style={styles.image} />
        <AppText weight={checked ? 'medium' : 'regular'} style={styles.label}>
          {label}
        </AppText>
      </Pressable>
    );
  };
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel="Imagem do tópico">
      <AppText style={[styles.label, { color: colors.muted }]}>Imagem do tópico</AppText>
      <View style={styles.options}>
        {IMAGE_KEYS.map((key) => option(key, NAMES[key]))}
        {option(null, 'Sem imagem')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { width: 100, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 2, borderRadius: 18, padding: 6 },
  image: { width: 80, height: 80 },
  label: { fontSize: 14, textAlign: 'center' },
});
