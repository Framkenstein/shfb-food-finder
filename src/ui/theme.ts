// Second Harvest brand toolkit. Deeper green (#00804f) for text and buttons so white-on-green passes WCAG AA.
export const brand = { palma: '#009861', matisse: '#2469a5', sienna: '#e8834a', butter: '#f1b551' };
export const light = {
  bg: '#ffffff', card: '#f4f7f3', line: '#e1e7df', ink: '#14201a', mute: '#5b6a61',
  green: '#00804f', greenSoft: '#e1f3eb', orange: '#b4531c', orangeSoft: '#fdeee3', onGreen: '#ffffff', closedPin: '#9aa59e',
};
export const dark: typeof light = {
  bg: '#121614', card: '#1c221e', line: '#2b332e', ink: '#eef2ee', mute: '#9aa89f',
  green: '#4fd19a', greenSoft: '#0f3324', orange: '#f3a173', orangeSoft: '#3a2214', onGreen: '#062016', closedPin: '#6b756f',
};
export type Colors = typeof light;

/** 'auto' follows the phone; the others are set with the Dark mode switch. */
export type Theme = 'auto' | 'light' | 'dark';
export const isDark = (theme: Theme, phoneDark: boolean) => (theme === 'auto' ? phoneDark : theme === 'dark');
/** Switching back to what the phone uses goes back to following the phone. */
export const themeFor = (wantDark: boolean, phoneDark: boolean): Theme => (wantDark === phoneDark ? 'auto' : wantDark ? 'dark' : 'light');
