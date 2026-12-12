// Recherche plein texte dans le manuel (manuel.html et en/manual.html).
//
// L'index est construit au chargement à partir du texte visible de la page :
// une entrée par section (h2 + son introduction) et une par sous-partie (h3 +
// tout ce qui la suit jusqu'au titre suivant). Rien n'est saisi deux fois, le
// manuel reste la seule source. La comparaison ignore la casse et les accents
// (« reglages » trouve « Réglages »), et chaque mot tapé doit figurer dans
// l'entrée pour qu'elle remonte.
//
// Ouverture : les boutons [data-doc-search-open], ⌘K / Ctrl+K, ou « / ».
// Choisir un résultat ferme la palette, fait défiler jusqu'au titre et
// surligne les mots trouvés dans le passage pendant quelques secondes.
(function () {
  const article = document.querySelector('.doc-content');
  if (!article) return;

  const EN = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const T = EN ? {
    placeholder: 'Search the manual…',
    label: 'Search the manual',
    close: 'Close',
    empty: 'Type a word: timecode, LTC, stereo, LUFS, cloud…',
    none: q => `No results for “${q}”`,
    count: n => n === 1 ? '1 result' : `${n} results`,
    hint: '↑↓ to navigate · ↵ to open · Esc to close',
  } : {
    placeholder: 'Rechercher dans le manuel…',
    label: 'Rechercher dans le manuel',
    close: 'Fermer',
    empty: 'Tapez un mot : timecode, LTC, stéréo, LUFS, cloud…',
    none: q => `Aucun résultat pour « ${q} »`,
    count: n => n === 1 ? '1 résultat' : `${n} résultats`,
    hint: '↑↓ pour naviguer · ↵ pour ouvrir · Échap pour fermer',
  };

  const MAX_RESULTS = 40;

  // ── Normalisation : minuscules, sans accents, caractère par caractère ──
  // La table `map` relie chaque position du texte normalisé à sa position
  // dans le texte d'origine, pour pouvoir surligner le bon passage.
  function fold(ch) {
    return ch.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }
  function normalize(str) {
    let out = '';
    const map = [];
    for (let i = 0; i < str.length; i++) {
      const f = fold(str[i]);
      for (let k = 0; k < f.length; k++) { out += f[k]; map.push(i); }
    }
    map.push(str.length);
    return { text: out, map };
  }
  // Plages [début, fin[ (dans le texte d'origine) où figurent les termes,
  // triées et fusionnées quand elles se chevauchent.
  function findRanges(str, ts) {
    const { text, map } = normalize(str);
    const ranges = [];
    for (const t of ts) {
      let i = 0;
      while ((i = text.indexOf(t, i)) !== -1) { ranges.push([map[i], map[i + t.length]]); i += t.length; }
    }
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const r of ranges) {
      const last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
      else merged.push(r);
    }
    return merged;
  }
  function terms(q) {
    return Array.from(new Set(normalize(q).text.split(/\s+/).filter(Boolean)));
  }

  function slug(str) {
    return normalize(str).text.replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function escapeHTML(s) {
    return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ── Construction de l'index ──
  // Les h3 reçoivent un id stable (section-titre) quand ils n'en ont pas, ce
  // qui rend aussi chaque sous-partie adressable par lien direct.
  const used = new Set(Array.from(document.querySelectorAll('[id]'), el => el.id));
  const entries = [];

  article.querySelectorAll('section.doc-section').forEach(section => {
    const h2 = section.querySelector('h2');
    if (!h2) return;
    const sectionTitle = h2.textContent.trim();
    let current = { section, sectionTitle, title: sectionTitle, heading: h2, anchor: section.id, nodes: [] };
    const flush = () => {
      const body = current.nodes.map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
      current.body = body;
      current.nTitle = normalize(current.title).text;
      current.nBody = normalize(body).text;
      current.nSection = normalize(sectionTitle).text;
      entries.push(current);
    };
    Array.from(section.children).forEach(el => {
      if (el === h2) return;
      if (el.tagName === 'H3') {
        flush();
        if (!el.id) {
          let id = `${section.id}-${slug(el.textContent)}` || section.id;
          let n = 2;
          const base = id;
          while (used.has(id)) id = `${base}-${n++}`;
          used.add(id);
          el.id = id;
        }
        current = { section, sectionTitle, title: el.textContent.trim(), heading: el, anchor: el.id, nodes: [] };
      } else {
        current.nodes.push(el);
      }
    });
    flush();
  });

  // ── Recherche ──
  function search(q) {
    const ts = terms(q);
    if (!ts.length) return [];
    const out = [];
    for (const e of entries) {
      let score = 0;
      let ok = true;
      for (const t of ts) {
        const inTitle = e.nTitle.includes(t);
        const inSection = e.nSection.includes(t);
        const bodyHits = countOccurrences(e.nBody, t);
        if (!inTitle && !inSection && !bodyHits) { ok = false; break; }
        if (inTitle) score += 20;
        if (inSection) score += 4;
        score += Math.min(bodyHits, 5);
      }
      if (ok) out.push({ entry: e, score, terms: ts });
    }
    // Tri par pertinence, puis dans l'ordre du manuel à égalité.
    out.sort((a, b) => b.score - a.score || entries.indexOf(a.entry) - entries.indexOf(b.entry));
    return out.slice(0, MAX_RESULTS);
  }
  function countOccurrences(hay, needle) {
    let n = 0, i = 0;
    while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; }
    return n;
  }

  // Surligne les termes dans une chaîne (déjà en clair), renvoie du HTML sûr.
  function highlight(str, ts) {
    const merged = findRanges(str, ts);
    if (!merged.length) return escapeHTML(str);
    let html = '', pos = 0;
    for (const [s, e] of merged) {
      html += escapeHTML(str.slice(pos, s)) + '<mark>' + escapeHTML(str.slice(s, e)) + '</mark>';
      pos = e;
    }
    return html + escapeHTML(str.slice(pos));
  }

  // Extrait ~180 caractères autour de la première occurrence dans le texte.
  function snippet(entry, ts) {
    const body = entry.body;
    if (!body) return '';
    const { text, map } = normalize(body);
    let first = -1;
    for (const t of ts) {
      const i = text.indexOf(t);
      if (i !== -1 && (first === -1 || i < first)) first = i;
    }
    const RADIUS = 90;
    let start = 0, end = Math.min(body.length, RADIUS * 2);
    if (first !== -1) {
      const at = map[first];
      start = Math.max(0, at - RADIUS);
      end = Math.min(body.length, at + RADIUS);
      if (start > 0) { const sp = body.indexOf(' ', start); if (sp !== -1 && sp < at) start = sp + 1; }
    }
    if (end < body.length) { const sp = body.lastIndexOf(' ', end); if (sp > start) end = sp; }
    return (start > 0 ? '… ' : '') + highlight(body.slice(start, end), ts) + (end < body.length ? ' …' : '');
  }

  // ── Palette ──
  const overlay = document.createElement('div');
  overlay.className = 'doc-search-overlay';
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="doc-search-dialog" role="dialog" aria-modal="true" aria-label="${escapeHTML(T.label)}">
      <div class="doc-search-bar">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>
        <input type="search" class="doc-search-input" placeholder="${escapeHTML(T.placeholder)}"
               aria-label="${escapeHTML(T.label)}" autocomplete="off" spellcheck="false"
               role="combobox" aria-expanded="false" aria-controls="doc-search-results" aria-autocomplete="list">
        <button type="button" class="doc-search-close" aria-label="${escapeHTML(T.close)}">Esc</button>
      </div>
      <div class="doc-search-status" aria-live="polite"></div>
      <ul class="doc-search-results" id="doc-search-results" role="listbox"></ul>
      <div class="doc-search-hint">${escapeHTML(T.hint)}</div>
    </div>`;
  document.body.appendChild(overlay);

  const input = overlay.querySelector('.doc-search-input');
  const list = overlay.querySelector('.doc-search-results');
  const status = overlay.querySelector('.doc-search-status');
  let results = [];
  let selected = 0;
  let lastFocus = null;

  function render() {
    const q = input.value.trim();
    results = search(q);
    selected = 0;
    list.innerHTML = '';
    input.setAttribute('aria-expanded', results.length ? 'true' : 'false');
    if (!q) { status.textContent = T.empty; return; }
    if (!results.length) { status.textContent = T.none(q); return; }
    status.textContent = T.count(results.length);
    results.forEach((r, i) => {
      const e = r.entry;
      const li = document.createElement('li');
      li.id = `doc-search-opt-${i}`;
      li.setAttribute('role', 'option');
      const crumb = e.heading.tagName === 'H3' ? `<span class="doc-search-crumb">${highlight(e.sectionTitle, r.terms)}</span>` : '';
      li.innerHTML = `<a href="#${encodeURIComponent(e.anchor)}">${crumb}`
        + `<span class="doc-search-title">${highlight(e.title, r.terms)}</span>`
        + `<span class="doc-search-snippet">${snippet(e, r.terms)}</span></a>`;
      li.querySelector('a').addEventListener('click', ev => { ev.preventDefault(); go(i); });
      li.addEventListener('mousemove', () => { if (selected !== i) select(i, false); });
      list.appendChild(li);
    });
    select(0, false);
  }

  function select(i, scroll = true) {
    const items = list.children;
    if (!items.length) return;
    selected = (i + items.length) % items.length;
    Array.from(items).forEach((li, k) => li.setAttribute('aria-selected', k === selected ? 'true' : 'false'));
    input.setAttribute('aria-activedescendant', items[selected].id);
    if (scroll) items[selected].scrollIntoView({ block: 'nearest' });
  }

  function open(prefill) {
    if (!overlay.hidden) { input.focus(); input.select(); return; }
    lastFocus = document.activeElement;
    // Le tiroir du sommaire mobile se referme : la palette prend sa place.
    const drawer = document.getElementById('toc-drawer');
    if (drawer && drawer.classList.contains('open')) {
      drawer.classList.remove('open');
      const ov = document.getElementById('toc-overlay');
      if (ov) ov.classList.remove('open');
      const fab = document.getElementById('toc-fab');
      if (fab) fab.setAttribute('aria-expanded', 'false');
    }
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    document.querySelectorAll('[data-doc-search-open]').forEach(b => b.setAttribute('aria-expanded', 'true'));
    if (typeof prefill === 'string') input.value = prefill;
    render();
    input.focus();
    input.select();
  }

  function close(restoreFocus = true) {
    if (overlay.hidden) return;
    overlay.hidden = true;
    document.body.style.overflow = '';
    document.querySelectorAll('[data-doc-search-open]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    if (restoreFocus && lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function go(i) {
    const r = results[i];
    if (!r) return;
    close(false);
    const e = r.entry;
    history.replaceState(null, '', '#' + e.anchor);
    e.heading.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    markInPage(e, r.terms);
    // Le titre prend le focus pour que la lecture au clavier reprenne là.
    e.heading.setAttribute('tabindex', '-1');
    e.heading.focus({ preventScroll: true });
  }

  // ── Surlignage dans la page ──
  let clearTimer = null;
  function clearMarks() {
    clearTimeout(clearTimer);
    article.querySelectorAll('mark.doc-hit').forEach(m => {
      const parent = m.parentNode;
      parent.replaceChild(document.createTextNode(m.textContent), m);
      parent.normalize();
    });
  }
  function markInPage(entry, ts) {
    clearMarks();
    const roots = [entry.heading, ...entry.nodes];
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: n => n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
      });
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      for (const node of nodes) {
        const str = node.nodeValue;
        const ranges = findRanges(str, ts);
        if (!ranges.length) continue;
        const frag = document.createDocumentFragment();
        let pos = 0;
        for (const [s, e] of ranges) {
          if (s > pos) frag.appendChild(document.createTextNode(str.slice(pos, s)));
          const m = document.createElement('mark');
          m.className = 'doc-hit';
          m.textContent = str.slice(s, e);
          frag.appendChild(m);
          pos = e;
        }
        if (pos < str.length) frag.appendChild(document.createTextNode(str.slice(pos)));
        node.parentNode.replaceChild(frag, node);
      }
    }
    clearTimer = setTimeout(() => {
      article.querySelectorAll('mark.doc-hit').forEach(m => m.classList.add('fade'));
      clearTimer = setTimeout(clearMarks, 800);
    }, 5000);
  }

  // ── Événements ──
  input.addEventListener('input', render);
  input.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); select(selected + 1); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); select(selected - 1); }
    else if (ev.key === 'Enter') { ev.preventDefault(); go(selected); }
    else if (ev.key === 'Escape') { ev.preventDefault(); close(); }
  });
  overlay.addEventListener('mousedown', ev => { if (ev.target === overlay) close(); });
  overlay.querySelector('.doc-search-close').addEventListener('click', () => close());
  // Piège du focus : Tab reste entre le champ et le bouton Fermer.
  overlay.addEventListener('keydown', ev => {
    if (ev.key !== 'Tab') return;
    const focusables = [input, overlay.querySelector('.doc-search-close')];
    const i = focusables.indexOf(document.activeElement);
    ev.preventDefault();
    focusables[(i + (ev.shiftKey ? -1 : 1) + focusables.length) % focusables.length].focus();
  });

  document.querySelectorAll('[data-doc-search-open]').forEach(b => {
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => open());
  });

  // Le libellé du raccourci suit la plateforme : ⌘K sur Mac, Ctrl K ailleurs.
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  document.querySelectorAll('.doc-search-kbd').forEach(k => { k.textContent = isMac ? '⌘K' : 'Ctrl K'; });

  document.addEventListener('keydown', ev => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      overlay.hidden ? open() : close();
      return;
    }
    if (ev.key === '/' && overlay.hidden && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      const t = ev.target;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (!typing) { ev.preventDefault(); open(); }
    }
  });

  // Lien profond : manuel.html?q=timecode ouvre la palette déjà remplie.
  const q = new URLSearchParams(location.search).get('q');
  if (q) open(q);
})();
