import { useColorScheme } from 'react-native';

import { themes, type Colors, type Mode } from './tokens';

export function useTheme(): { colors: Colors; mode: Mode } {
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { colors: themes.vinho[mode], mode };
}
