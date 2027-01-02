import { Image } from 'expo-image';

import { useTheme } from '@/theme';

const mark = require('../../../assets/images/logo-mark.png');

/** AgroTech logo tile. Its green background is part of the image, so it looks the same in light and dark mode. */
export function BrandMark({ size = 48 }: { size?: number }) {
  const t = useTheme();
  const borderRadius = size >= 56 ? t.radius.lg : t.radius.md;
  return <Image source={mark} style={{ width: size, height: size, borderRadius }} contentFit="cover" accessible={false} />;
}
