import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { useSecretTheme } from '@/theme/SecretThemeProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { secretInk } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { dayAndMonth, greeting } from '@/ui/dates';

const FLOWERS = [
  [40, 38, 5], [50, 42, 4], [46, 55, 4], [62, 58, 5], [34, 46, 3], [142, 52, 5], [131, 53, 4],
  [128, 68, 5], [114, 74, 3], [104, 18, 5], [96, 28, 4], [108, 34, 4], [84, 46, 3],
] as const;

const greetingFor = (now: Date, name?: string) => (name ? `${greeting(now)}, ${name}` : greeting(now));

type Props = { now: Date; /** Missing until the account has one. */ name?: string };

export function Hero({ now, name }: Props) {
  return useSecretTheme().active ? <SecretHero now={now} name={name} /> : <ClassicHero now={now} name={name} />;
}

function SecretHero({ now, name }: Props) {
  const { colors, mode, shape } = useTheme();
  const { sun, greeting: greetingColor } = secretInk[mode];
  return (
    <View style={[styles.secret, shape.hero, { backgroundColor: colors.hero }]}>
      <View style={[styles.sun, { backgroundColor: sun }]} />
      <AppText weight="medium" style={[styles.date, { color: colors.onHero }]}>
        {dayAndMonth(now).toUpperCase()}
      </AppText>
      <AppText
        accessibilityRole="header"
        accessibilityLabel={greetingFor(now, name)}
        weight="medium"
        style={[styles.title, { color: name ? colors.onHero : greetingColor }]}>
        {greeting(now)}
        {name ? (
          <AppText weight="medium" style={[styles.title, { color: greetingColor }]}>
            {`,\n${name}`}
          </AppText>
        ) : null}
      </AppText>
      <AppText style={{ color: colors.onHero }}>Sua vida organizada,{'\n'}no seu ritmo.</AppText>
    </View>
  );
}

function ClassicHero({ now, name }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.hero, { backgroundColor: colors.heroSide }]}>
      <View style={[styles.panel, { backgroundColor: colors.hero }]} />
      <View style={styles.plant} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={150} height={244} viewBox="0 0 160 260">
          <Path
            d="M86 140C88 100 70 70 40 38M84 118C100 90 112 70 142 52M80 100C76 70 90 40 104 18"
            stroke={colors.text}
            strokeWidth={1.6}
            fill="none"
          />
          <G fill={colors.accent}>
            {FLOWERS.map(([cx, cy, r]) => (
              <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
            ))}
          </G>
          <Path
            d="M76 136h20v16c0 6 4 8 12 12 12 6 12 22 0 28 22 10 28 50 0 62H64c-28-12-22-52 0-62-12-6-12-22 0-28 8-4 12-6 12-12z"
            fill={colors.surface}
          />
          <Path
            d="M100 216h58c-2 14-12 20-22 22v10h10v6h-34v-6h10v-10c-10-2-20-8-22-22z"
            fill={colors.accent}
          />
          <Rect x={0} y={252} width={160} height={8} fill={colors.line} />
        </Svg>
      </View>
      <View style={styles.text}>
        <AppText style={[styles.date, { color: colors.onHero }]}>{dayAndMonth(now).toUpperCase()}</AppText>
        <AppText
          accessibilityRole="header"
          accessibilityLabel={greetingFor(now, name)}
          weight="light"
          style={[styles.title, { color: colors.onHero }]}>
          {name ? `${greeting(now)},\n${name}` : greeting(now)}
        </AppText>
        <AppText weight="light" style={{ color: colors.onHero }}>
          Sua vida organizada,{'\n'}no seu ritmo.
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  secret: { overflow: 'hidden', paddingVertical: 28, paddingHorizontal: 24, gap: 12 },
  sun: { position: 'absolute', right: -34, top: -34, width: 150, height: 150, borderRadius: 75 },
  hero: { minHeight: 260, overflow: 'hidden' },
  panel: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '82%', borderTopRightRadius: 200 },
  plant: { position: 'absolute', right: 0, bottom: 0 },
  text: { paddingVertical: 28, paddingLeft: 24, paddingRight: 150, gap: 14 },
  date: { fontSize: 12, letterSpacing: 3 },
  title: { fontSize: 34 },
});
