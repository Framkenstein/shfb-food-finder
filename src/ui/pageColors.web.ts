import { useEffect } from 'react';

/** Match the page and the browser's own bars to the app, also when the Dark mode switch differs from the phone. */
export function usePageColors(bg: string, dark: boolean) {
  useEffect(() => {
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    document.body.style.backgroundColor = bg;
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', bg));
  }, [bg, dark]);
}
