import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { isDraft, privacyPage } from '../scripts/privacy-page.mjs';

const md = '# Policy\n\n**Effective date:** January 1, 2027\n\n**No tracking.** None.';
describe('privacy policy page', () => {
  it('publishes an approved policy', () => {
    expect(privacyPage(md)).toContain('<strong>No tracking.</strong> None.');
  });
  it('never publishes a draft or a policy without its date', () => {
    expect(privacyPage(`*Draft for the food bank.*\n\n${md}`)).toBeNull();
    expect(privacyPage(md.replace('January 1, 2027', '[date of first release]'))).toBeNull();
    expect(isDraft('**Fecha de vigencia:** [fecha del primer lanzamiento]')).toBe(true);
  });
  it('has the food bank address in both languages', () => {
    expect(readFileSync('docs/privacy-policy.md', 'utf8').match(/800 Ohlone Parkway/g)).toHaveLength(2);
  });
});
