import { describe, it, expect } from 'vitest';
import { isDark, themeFor } from '../src/ui/theme';

describe('dark mode switch', () => {
  it('follows the phone until it is changed', () => {
    expect(isDark('auto', true)).toBe(true);
    expect(isDark('auto', false)).toBe(false);
  });
  it('keeps the choice when the phone changes', () => {
    expect(isDark(themeFor(false, true), false)).toBe(false);
    expect(isDark(themeFor(false, true), true)).toBe(false);
    expect(isDark(themeFor(true, false), true)).toBe(true);
  });
  it('goes back to following the phone when switched back to match it', () => {
    expect(themeFor(true, true)).toBe('auto');
    expect(themeFor(false, false)).toBe('auto');
  });
});
