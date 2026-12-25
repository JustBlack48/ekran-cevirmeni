// Modelin gizli işaretlerini ayıklar ve metni güvenli HTML'e çevirir.
export const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function parse(raw, done = true) {
  let heard = ''; const keep = [], rem = [];
  let t = raw.replace(/\[DUYDUM:\s*([^\]]*)\]/g, (_, x) => { heard = heard || x.trim(); return ''; })
    .replace(/\[HATIRLA:\s*([^\]]*)\]/g, (_, x) => { if (x.trim()) keep.push(x.trim()); return ''; })
    .replace(/\[HATIRLAT:\s*(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)\s*\|\s*([^\]]+)\]/g, (_, y, mo, d, h, mi, x) => { rem.push({ at: new Date(+y, mo - 1, +d, +h, +mi).getTime(), text: x.trim() }); return ''; });
  if (!done) { // yarım gelen işareti ekrana basma
    const i = t.lastIndexOf('[');
    if (i >= 0 && ['[DUYDUM:', '[HATIRLA:', '[HATIRLAT:'].some(m => t.slice(i).startsWith(m) || m.startsWith(t.slice(i)))) t = t.slice(0, i);
  }
  return { text: t.trim(), heard, keep, rem };
}

const inline = s => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
  .replace(/\[([^\]]+)\]\((https?:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

export function md(src) {
  const out = []; const L = src.split('\n'); let i = 0;
  const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
  while (i < L.length) {
    const l = L[i];
    if (/^\s*```/.test(l)) { const b = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) b.push(L[i++]); i++; out.push(`<pre><code>${esc(b.join('\n'))}</code></pre>`); continue; }
    if (!l.trim() || /^\s*-{3,}\s*$/.test(l)) { i++; continue; }
    let m = l.match(/^#{1,6}\s+(.*)/);
    if (m) { out.push(`<h4>${inline(m[1])}</h4>`); i++; continue; }
    if (l.includes('|') && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(L[i + 1] || '') && L[i + 1].includes('|')) {
      let h = `<tr>${cells(l).map(c => `<th>${c}</th>`).join('')}</tr>`; i += 2;
      while (i < L.length && L[i].includes('|')) h += `<tr>${cells(L[i++]).map(c => `<td>${c}</td>`).join('')}</tr>`;
      out.push(`<div class="tw"><table>${h}</table></div><p class="tbs"><button class="tb" data-tx>Excel olarak kaydet</button><button class="tb" data-tab>Kopyala</button></p>`); continue;
    }
    const li = /^\s*([-*•]|\d+[.)])\s+(.*)/;
    if ((m = l.match(li))) {
      const ol = /\d/.test(m[1]); const st = parseInt(m[1]) || 1; let h = '';
      while (i < L.length && (m = L[i].match(li)) && /\d/.test(m[1]) === ol) { h += `<li>${inline(m[2])}</li>`; i++; }
      out.push(ol ? `<ol start="${st}">${h}</ol>` : `<ul>${h}</ul>`); continue;
    }
    const p = []; while (i < L.length && L[i].trim() && !li.test(L[i]) && !/^(#{1,6}\s|\s*```)/.test(L[i])) p.push(inline(L[i++]));
    out.push(`<p>${p.join('<br>')}</p>`);
  }
  return out.join('');
}

export const plain = s => s.replace(/```[\s\S]*?```/g, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^\s*\|?[\s:|-]*-[\s:|-]*$/gm, '')
  .replace(/[*#`_|]/g, ' ').replace(/[ \t]+/g, ' ').trim();
