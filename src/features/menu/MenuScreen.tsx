import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOrganizer } from '@/data/OrganizerProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { TopicImage } from '@/ui/TopicImage';

export function MenuScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { organizer } = useOrganizer();
  const { pagina: current } = useLocalSearchParams<{ pagina?: string }>();

  const openPage = (id: string) => router.dismissTo({ pathname: '/pagina/[id]', params: { id } });
  const open = (href: Href) => router.replace(href);

  return (
    <View style={styles.fill}>
      <ScrollView
        style={[styles.panel, { backgroundColor: colors.surface }]}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.row}>
          <AppText accessibilityRole="header" weight="medium" style={styles.title}>
            MENU
          </AppText>
          <IconButton icon="close" label="Fechar menu" onPress={() => router.back()} />
        </View>
        <MenuLink label="Início" onPress={() => router.dismissTo('/')} />
        {organizer.topics().map((topic) => (
          <View key={topic.id} style={[styles.topic, { borderTopColor: colors.line }]}>
            <View style={styles.row}>
              <TopicImage imageKey={topic.imageKey} style={styles.image} />
              <AppText weight="medium" style={[styles.topicName, { color: colors.accent }]}>
                {topic.name.toUpperCase()}
              </AppText>
              <IconButton
                icon="edit"
                label={`Editar tópico ${topic.name}`}
                color={colors.accent}
                onPress={() => open({ pathname: '/editar/topico', params: { id: topic.id } })}
              />
            </View>
            {topic.pages.map((page) => (
              <MenuLink key={page.id} label={page.name} selected={page.id === current} onPress={() => openPage(page.id)} />
            ))}
            <MenuLink
              label="+ Nova página"
              hint={`Em ${topic.name}`}
              muted
              onPress={() => open({ pathname: '/editar/pagina', params: { topico: topic.id } })}
            />
          </View>
        ))}
        <Button label="Novo tópico" onPress={() => open('/editar/topico')} />
        <Button label="Temas" kind="link" onPress={() => open('/temas')} />
        <Button label="Conta" kind="link" onPress={() => open('/conta')} />
      </ScrollView>
      <Pressable accessibilityLabel="Fechar menu tocando fora" style={styles.outside} onPress={() => router.back()} />
    </View>
  );
}

type LinkProps = { label: string; hint?: string; selected?: boolean; muted?: boolean; onPress: () => void };

function MenuLink({ label, hint, selected = false, muted = false, onPress }: LinkProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.link, selected && { backgroundColor: colors.selected }]}>
      <AppText style={{ color: selected ? colors.accent : muted ? colors.muted : colors.text }}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(20, 8, 10, 0.55)' },
  outside: { flex: 1 },
  panel: { width: '86%', maxWidth: 340, flexGrow: 0, borderTopRightRadius: 70 },
  content: { paddingHorizontal: 16, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { letterSpacing: 5 },
  topic: { borderTopWidth: 1, paddingTop: 6 },
  topicName: { flex: 1, fontSize: 13, letterSpacing: 3 },
  image: { width: 44, height: 44 },
  link: { minHeight: 44, justifyContent: 'center', borderRadius: 22, paddingHorizontal: 14, paddingVertical: 6 },
});
