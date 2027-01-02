import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { ImageKey } from '@/theme/imageKeys';
import { useSecretTheme } from '@/theme/SecretThemeProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { secretInk } from '@/theme/tokens';

const TINT: Record<ImageKey, string> = {
  rotina: '#FFD9C2',
  estudos: '#CFE6F7',
  criancas: '#FFEBA6',
  financas: '#CDEBCB',
  'rede-social': '#E6DAF7',
};
const DARK_TILE = '#FFF6E0';

/** Shows nothing outside the secret theme, or while the image is not on this device. */
export function TopicImage({ imageKey, style }: { imageKey: string | null; style: StyleProp<ViewStyle> }) {
  const { active, images } = useSecretTheme();
  const { mode } = useTheme();
  const key = imageKey as ImageKey | null;
  const uri = active && key ? images[key] : undefined;
  if (!uri || !key) return null;
  const light = mode === 'light';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, { backgroundColor: light ? TINT[key] : DARK_TILE, borderColor: secretInk[mode].outline }, style]}>
      <Image
        testID={`image-${key}`}
        source={{ uri }}
        resizeMode="contain"
        style={styles.image}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 14, borderWidth: 1, padding: 4, overflow: 'hidden', isolation: 'isolate' },
  image: { width: '100%', height: '100%', mixBlendMode: 'multiply', filter: [{ brightness: 1.05 }] },
});
