import { Stack, usePathname } from 'expo-router';

import { OrganizerProvider, useOrganizer } from '@/data/OrganizerProvider';
import { useAuth } from '@/features/auth/AuthProvider';
import { SecretThemeProvider } from '@/theme/SecretThemeProvider';
import { useTheme } from '@/theme/ThemeProvider';

export const unstable_settings = { anchor: 'index' };

export default function AppLayout() {
  const { account } = useAuth();
  if (!account) return null;
  return (
    <OrganizerProvider key={account.id} accountId={account.id}>
      <SecretThemeProvider accountId={account.id}>
        <Screens />
      </SecretThemeProvider>
    </OrganizerProvider>
  );
}

function Screens() {
  const { colors } = useTheme();
  // Asking while a form is open would throw away what the person is writing.
  const writing = usePathname().startsWith('/editar/');
  const askName = useOrganizer().organizer.profile()?.name === '' && !writing;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={!askName}>
        <Stack.Screen name="index" />
        <Stack.Screen name="pagina/[id]" />
        <Stack.Screen
          name="menu"
          options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }}
        />
        <Stack.Screen name="temas" options={{ presentation: 'modal' }} />
        <Stack.Screen name="conta" options={{ presentation: 'modal' }} />
        <Stack.Screen name="editar/topico" options={{ presentation: 'modal' }} />
        <Stack.Screen name="editar/pagina" options={{ presentation: 'modal' }} />
        <Stack.Screen name="editar/item" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={askName}>
        <Stack.Screen name="nome" />
      </Stack.Protected>
    </Stack>
  );
}
