export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const typography = {
  display: { fontSize: 27, lineHeight: 33, fontWeight: '800' },
  title: { fontSize: 23, lineHeight: 29, fontWeight: '800' },
  subtitle: { fontSize: 18, lineHeight: 24, fontWeight: '800' },
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: '800' },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '800' },
  caption: { fontSize: 12, lineHeight: 17, fontWeight: '400' },
  eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
} as const;

/** Minimum touch target size (Android 48dp guideline). */
export const touchTarget = 48;
