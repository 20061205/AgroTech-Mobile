import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

/** SF Symbols on iOS, Material Symbols (bundled font) on Android and web. */
const icons = {
  home: { ios: 'house', android: 'home', web: 'home' },
  market: { ios: 'storefront', android: 'storefront', web: 'storefront' },
  scan: { ios: 'camera.viewfinder', android: 'photo_camera', web: 'photo_camera' },
  community: { ios: 'bubble.left.and.bubble.right', android: 'forum', web: 'forum' },
  assistant: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  account: { ios: 'person.crop.circle', android: 'person', web: 'person' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  leaf: { ios: 'leaf', android: 'eco', web: 'eco' },
  library: { ios: 'books.vertical', android: 'menu_book', web: 'menu_book' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  arrowRight: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  remove: { ios: 'minus', android: 'remove', web: 'remove' },
  orders: { ios: 'list.bullet.rectangle', android: 'receipt_long', web: 'receipt_long' },
  incoming: { ios: 'tray.and.arrow.down', android: 'inbox', web: 'inbox' },
  mail: { ios: 'envelope', android: 'mail', web: 'mail' },
  location: { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' },
  basket: { ios: 'basket', android: 'shopping_basket', web: 'shopping_basket' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  success: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  themeSystem: { ios: 'circle.lefthalf.filled', android: 'contrast', web: 'contrast' },
  themeLight: { ios: 'sun.max', android: 'light_mode', web: 'light_mode' },
  themeDark: { ios: 'moon', android: 'dark_mode', web: 'dark_mode' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: ColorValue }) {
  return <SymbolView name={icons[name]} size={size} tintColor={color} />;
}
