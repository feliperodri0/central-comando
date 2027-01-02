import { Text, type TextProps } from 'react-native';

import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Props = TextProps & { weight?: keyof typeof fonts };

export function AppText({ weight = 'regular', style, ...props }: Props) {
  const { colors } = useTheme();
  return <Text {...props} style={[{ color: colors.text, fontFamily: fonts[weight], fontSize: 16 }, style]} />;
}
