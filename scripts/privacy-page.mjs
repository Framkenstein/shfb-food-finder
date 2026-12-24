/** Web page of docs/privacy-policy.md, or null while it is a draft (so nothing goes out in the food bank's name before they approve it). */
export const isDraft = md => /^\*Draft/m.test(md) || /\[(date|fecha)[^\]]*\](?!\()/.test(md);

export function privacyPage(md, { allowDraft = false } = {}) {
  if (isDraft(md) && !allowDraft) return null;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/^\*(.+)\*$/, '<em>$1</em>');
  const body = md.replace(/<!--[\s\S]*?-->/g, '').split(/\n{2,}/).map(b => b.trim()).filter(Boolean).map(b => {
    const h = b.match(/^(#{1,3}) (.+)$/);
    return h ? `<h${h[1].length}${h[2] === 'Español' ? ' id="es" lang="es"' : ''}>${inline(h[2])}</h${h[1].length}>` : `<p>${inline(b.replace(/\n/g, ' '))}</p>`;
  }).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Privacy policy: Second Harvest Food Finder</title>
<style>body{font:17px/1.55 "Open Sans",system-ui,sans-serif;max-width:42rem;margin:0 auto;padding:24px 20px 64px;color:#14201a;background:#fff}h1,h2{line-height:1.2}h2{margin-top:2.2em;color:#00804f}
@media(prefers-color-scheme:dark){body{background:#121614;color:#eef2ee}h2{color:#4fd19a}}</style></head><body>
${body}
</body></html>`;
}
