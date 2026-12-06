/* The Source Directory: client-side search / filter / sort over data/projects.json */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const LANG_COLORS = { Python: '#3572A5', TypeScript: '#3178c6', JavaScript: '#f1e05a', Go: '#00ADD8', HTML: '#e34c26', 'C#': '#178600', Rust: '#dea584', Shell: '#89e051', CSS: '#563d7c', 'C++': '#f34b7d', Svelte: '#ff3e00', PHP: '#4F5D95', PowerShell: '#012456' };
  const state = { q: '', cat: 'All', lang: '', topic: '', sort: 'pushed', view: LS.get('catalog-view', 'cards') };
  let repos = [], saved = new Set(LS.get('catalog-saved', []));

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fmtDate = iso => new Date(iso).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
  const ago = iso => { const d = (Date.now() - new Date(iso)) / 864e5; if (d < 1) return 'today'; if (d < 30) return Math.floor(d) + 'd ago'; if (d < 365) return Math.floor(d / 30) + 'mo ago'; return (d / 365).toFixed(1) + 'y ago'; };
  const pad = n => String(n).padStart(3, '0');

  function setMode(m) {
    document.documentElement.dataset.printMode = m; LS.set('catalog-mode', m); try { localStorage.setItem('catalog-mode', m); } catch {}
    document.querySelectorAll('.stock-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  }

  function matches(r) {
    if (state.cat !== 'All' && state.cat !== 'Forks' && r.category !== state.cat) return false;
    if (state.lang && (r.language || 'None') !== state.lang) return false;
    if (state.topic && !r.topics.includes(state.topic)) return false;
    if (state.q) {
      const hay = (r.name + ' ' + r.description + ' ' + r.topics.join(' ') + ' ' + (r.language || '') + ' ' + r.category).toLowerCase();
      return state.q.toLowerCase().split(/\s+/).every(t => hay.includes(t));
    }
    return true;
  }
  const sorters = {
    pushed: (a, b) => b.pushed.localeCompare(a.pushed),
    created: (a, b) => b.created.localeCompare(a.created),
    stars: (a, b) => b.stars - a.stars || b.pushed.localeCompare(a.pushed),
    name: (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
  };

  function card(r, i) {
    const c = el('article', 'card');
    c.append(el('span', 'folio', 'No. ' + pad(i + 1)));
    c.append(el('span', 'cat', r.category));
    const h = el('h3'); const a = el('a', null, r.name); a.href = r.url; a.rel = 'noopener'; h.append(a); c.append(h);
    c.append(el('p', 'desc' + (r.description ? '' : ' empty'), r.description || 'No description yet.'));
    if (r.topics.length) { const t = el('div', 'tags'); r.topics.slice(0, 5).forEach(x => { const b = el('button', 'tag', x); b.type = 'button'; b.title = 'Filter by topic ' + x; b.addEventListener('click', () => { state.topic = x; $('#f-topic').value = x; render(); }); t.append(b); }); c.append(t); }
    const m = el('div', 'meta');
    if (r.language) { const l = el('span', 'lang', r.language); l.style.setProperty('--dot', LANG_COLORS[r.language] || 'var(--secondary-ink)'); m.append(l); }
    if (r.stars) m.append(el('span', null, '★ ' + r.stars));
    const t = el('time', null, 'pushed ' + ago(r.pushed)); t.dateTime = r.pushed; t.title = fmtDate(r.pushed); m.append(t);
    if (r.archived) m.append(el('span', null, 'archived'));
    c.append(m);
    const acts = el('div', 'acts');
    const repo = el('a', null, 'Repository ↗'); repo.href = r.url; repo.rel = 'noopener'; acts.append(repo);
    if (r.homepage) { const l = el('a', null, 'Live ↗'); l.href = r.homepage; l.rel = 'noopener'; acts.append(l); }
    const s = el('button', 'pushpad', saved.has(r.name) ? 'Saved ✓' : 'Save'); s.type = 'button'; s.setAttribute('aria-pressed', String(saved.has(r.name)));
    s.setAttribute('aria-label', (saved.has(r.name) ? 'Remove ' : 'Save ') + r.name + ' reading list');
    s.addEventListener('click', () => { saved.has(r.name) ? saved.delete(r.name) : saved.add(r.name); LS.set('catalog-saved', [...saved]); render(); });
    acts.append(s); c.append(acts);
    return c;
  }

  function renderCats(counts) {
    const box = $('#cats'); box.replaceChildren();
    const order = ['All', ...Object.keys(counts).filter(k => k !== 'All' && k !== 'Forks').sort((a, b) => counts[b] - counts[a])];
    order.forEach(k => { const b = el('button', 'chip', k); b.type = 'button'; b.setAttribute('aria-pressed', String(state.cat === k)); b.append(el('b', null, counts[k] ?? 0)); b.addEventListener('click', () => { state.cat = k; render(); }); box.append(b); });
  }

  function render() {
    const base = repos.filter(r => !r.fork);
    const counts = { All: 0 };
    // category counts reflect the other active filters, not the category itself
    const prev = state.cat; state.cat = 'All';
    base.filter(matches).forEach(r => { counts[r.category] = (counts[r.category] || 0) + 1; counts.All++; });
    state.cat = prev;
    renderCats(counts);

    const list = base.filter(matches).filter(r => state.cat === 'All' || r.category === state.cat).sort(sorters[state.sort]);
    const forks = repos.filter(r => r.fork).filter(matches).sort(sorters[state.sort]);
    const res = $('#results'), fk = $('#forks');
    res.className = 'results view-' + state.view; fk.className = 'results view-' + state.view;
    res.replaceChildren(...(list.length ? list.map(card) : [el('p', 'empty-state', 'No projects match. Try fewer filters.')]));
    fk.replaceChildren(...forks.map(card));
    $('#forks-count').textContent = forks.length + ' of ' + repos.filter(r => r.fork).length;
    $('#forks-wrap').hidden = !repos.some(r => r.fork);
    if (state.cat === 'Forks' || (state.q && forks.length)) $('#forks-wrap').open = true;
    const total = base.length;
    $('#status').textContent = `Showing ${list.length} of ${total} projects` + (forks.length ? ` · ${forks.length} matching forks below` : '') + (state.q ? ` · “${state.q}”` : '');
    document.querySelectorAll('.view-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
    renderDesk();
    syncHash();
  }

  function renderDesk() {
    const q = $('#queue'); q.replaceChildren();
    const items = repos.filter(r => saved.has(r.name));
    if (!items.length) q.append(el('p', 'queue-empty', 'Nothing saved yet. Use “Save” on any entry.'));
    items.forEach(r => { const a = el('a', null, r.name); a.href = r.url; a.rel = 'noopener'; q.append(a); });
    $('#saved-count').textContent = String(items.length).padStart(2, '0');
    $('#copy-list').disabled = $('#clear-list').disabled = !items.length;
  }

  function syncHash() {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q); if (state.cat !== 'All') p.set('cat', state.cat); if (state.lang) p.set('lang', state.lang);
    if (state.topic) p.set('topic', state.topic); if (state.sort !== 'pushed') p.set('sort', state.sort);
    const s = p.toString(); history.replaceState(null, '', s ? '#?' + s : location.pathname + location.search);
  }
  function readHash() {
    if (!location.hash.startsWith('#?')) return;
    const p = new URLSearchParams(location.hash.slice(2));
    state.q = p.get('q') || ''; state.cat = p.get('cat') || 'All'; state.lang = p.get('lang') || ''; state.topic = p.get('topic') || ''; state.sort = p.get('sort') || 'pushed';
  }

  function fillSelects() {
    const lc = {}, tc = {};
    repos.forEach(r => { const l = r.language || 'None'; lc[l] = (lc[l] || 0) + 1; r.topics.forEach(t => tc[t] = (tc[t] || 0) + 1); });
    const L = $('#f-lang'), T = $('#f-topic');
    L.replaceChildren(new Option('All languages', '')); Object.entries(lc).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => L.append(new Option(`${k} (${v})`, k)));
    T.replaceChildren(new Option('All topics', '')); Object.entries(tc).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).forEach(([k, v]) => T.append(new Option(`${k} (${v})`, k)));
    L.value = state.lang; T.value = state.topic; $('#f-sort').value = state.sort; $('#q').value = state.q;
  }

  function cover(data) {
    const originals = repos.filter(r => !r.fork), langs = new Set(originals.map(r => r.language).filter(Boolean));
    const cats = new Set(originals.map(r => r.category));
    const stat = (n, label) => { const d = el('div'); d.append(el('dt', null, label), el('dd', null, String(n))); return d; };
    $('#cover-stats').replaceChildren(stat(originals.length, 'Original projects'), stat(repos.length - originals.length, 'Forks'), stat(cats.size, 'Categories'), stat(langs.size, 'Languages'));
    $('#cover-date').textContent = new Date(data.generated).toLocaleDateString('en-CA', { year: 'numeric', month: 'long' }) + ' / Live index';
    const g = $('#generated'); g.textContent = fmtDate(data.generated); g.dateTime = data.generated;
  }

  function bind() {
    document.querySelectorAll('.stock-btn').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
    setMode(document.documentElement.dataset.printMode || 'darkroom');
    let t; $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim(); render(); }, 120); });
    $('#f-lang').addEventListener('change', e => { state.lang = e.target.value; render(); });
    $('#f-topic').addEventListener('change', e => { state.topic = e.target.value; render(); });
    $('#f-sort').addEventListener('change', e => { state.sort = e.target.value; render(); });
    document.querySelectorAll('.view-switch button').forEach(b => b.addEventListener('click', () => { state.view = b.dataset.view; LS.set('catalog-view', state.view); render(); }));
    $('#clear-list').addEventListener('click', () => { saved.clear(); LS.set('catalog-saved', []); render(); });
    $('#copy-list').addEventListener('click', async () => {
      const md = '# Reading list\n\n' + repos.filter(r => saved.has(r.name)).map(r => `- [${r.name}](${r.url})${r.description ? ' — ' + r.description : ''}`).join('\n') + '\n';
      const s = $('#desk-status');
      try { await navigator.clipboard.writeText(md); s.textContent = 'Copied.'; } catch { s.textContent = 'Copy blocked by the browser.'; }
    });
    document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#directory').scrollIntoView(); $('#q').focus(); } });
  }

  fetch('data/projects.json', { cache: 'no-cache' }).then(r => r.json()).then(data => {
    repos = data.repos; readHash(); fillSelects(); cover(data); bind(); render();
  }).catch(err => { $('#status').textContent = 'Could not load data/projects.json: ' + err.message; });
})();
