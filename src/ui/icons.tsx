import Svg, { Circle, Path } from 'react-native-svg';

const PATHS = {
  menu: 'M3 7h18M3 12h12M3 17h18',
  add: 'M12 5v14M5 12h14',
  edit: 'M4 20l4-1L19 8l-3-3L5 16z',
  close: 'M6 6l12 12M18 6L6 18',
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  check: 'M6 12.5l4 4L18 8',
  locked: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
  unlocked: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 7.5-2',
  account: 'M4 20c1-4 4-6 8-6s7 2 8 6',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, color, size = 24 }: { name: IconName; color: string; size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round">
      <Path d={PATHS[name]} />
      {name === 'account' ? <Circle cx={12} cy={8} r={4} /> : null}
    </Svg>
  );
}
