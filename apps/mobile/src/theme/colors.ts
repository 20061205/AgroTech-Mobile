export type Palette = {
  /** Screen background. */
  background: string;
  /** Cards, headers, drawer. */
  surface: string;
  /** Form panels and secondary blocks. */
  surfaceMuted: string;
  /** Subtle nested blocks (price cards, fertilizer stages). */
  surfaceSubtle: string;
  border: string;
  inputBorder: string;
  /** Headings and strong text. */
  text: string;
  /** Paragraph text. */
  textBody: string;
  /** Secondary text, hints, empty states. */
  textMuted: string;
  /** Metadata such as sources and dates. */
  textMeta: string;
  placeholder: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  onPrimarySoft: string;
  /** Uppercase tags and category labels. */
  accent: string;
  price: string;
  heroBackground: string;
  heroTitle: string;
  heroBody: string;
  heroEyebrow: string;
  successBackground: string;
  successText: string;
  dangerBackground: string;
  dangerText: string;
  overlay: string;
};

/** Light palette: the original AgroTech greens. */
export const lightPalette: Palette = {
  background: '#f5f8f2',
  surface: '#ffffff',
  surfaceMuted: '#eaf2e7',
  surfaceSubtle: '#eff6e9',
  border: '#e4ebe1',
  inputBorder: '#d9e5d9',
  text: '#193e2e',
  textBody: '#345244',
  textMuted: '#708276',
  textMeta: '#587567',
  placeholder: '#8a9a8f',
  primary: '#195e46',
  onPrimary: '#ffffff',
  primarySoft: '#e1eee2',
  onPrimarySoft: '#195e46',
  accent: '#44805c',
  price: '#24704d',
  heroBackground: '#195e46',
  heroTitle: '#ffffff',
  heroBody: '#d8eadc',
  heroEyebrow: '#b5dd9e',
  successBackground: '#e2f1dc',
  successText: '#215238',
  dangerBackground: '#fbe9e7',
  dangerText: '#a1261b',
  overlay: 'rgba(0,0,0,0.04)',
};

/** Dark palette: same hues, tuned for contrast on dark surfaces. */
export const darkPalette: Palette = {
  background: '#0e1712',
  surface: '#16221b',
  surfaceMuted: '#1b2a21',
  surfaceSubtle: '#1d2d23',
  border: '#2a3b31',
  inputBorder: '#34483c',
  text: '#e4efe7',
  textBody: '#c3d4c8',
  textMuted: '#93a89a',
  textMeta: '#a3b8aa',
  placeholder: '#7a8f81',
  primary: '#6cc497',
  onPrimary: '#0b2318',
  primarySoft: '#1f3a2c',
  onPrimarySoft: '#a8dcbf',
  accent: '#8fd0a8',
  price: '#7fd3a5',
  heroBackground: '#173d2e',
  heroTitle: '#f2f8f3',
  heroBody: '#c4dccb',
  heroEyebrow: '#b5dd9e',
  successBackground: '#1f3a2c',
  successText: '#bfe6cc',
  dangerBackground: '#3b1f1c',
  dangerText: '#ffb4ab',
  overlay: 'rgba(255,255,255,0.06)',
};
