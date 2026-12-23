// 2earl combobox (2EARL_THEME.md → Combobox). A <select data-combo> becomes a text field that
// filters a list as you type: an ARIA 1.2 combobox with a listbox popup. The select stays in the
// form, hidden, and keeps the value, so the form works the same with or without this script.
//
//   <label>City <select name="city" data-combo>…</select></label>
//   <label>District <select name="district" data-combo data-combo-parent="city">
//     <optgroup label="Adana"><option>Seyhan</option>…</optgroup>…</select></label>
//
// With data-combo-parent, the options are the ones in the optgroup named by the parent's value.
// Matching ignores case and Turkish marks: "izmir", "IZMIR" and "İzmir" find İzmir; "cankaya"
// finds Çankaya. Words may come in any order ("bah ev" finds Bahçelievler only if both match).
(() => {
  const tr = document.documentElement.lang === 'tr';
  const say = {
    none: tr ? 'Eşleşen yok' : 'No match',
    results: (n) => (tr ? `${n} sonuç` : `${n} result${n === 1 ? '' : 's'}`),
    toggle: tr ? 'Seçenekleri göster' : 'Show options',
    more: (n) => (tr ? `${n} sonuç daha: yazmaya devam edin` : `${n} more: keep typing`),
    first: tr ? 'Önce üst alanı seçin' : 'Choose the field above first',
  };
  const fold = (s) =>
    s
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  const LIMIT = 60;
  let seq = 0;

  function enhance(select) {
    const n = ++seq;
    const id = `combo-${n}`;
    const all = [];
    for (const option of select.options) {
      if (option.value === '') continue;
      const group =
        option.parentElement instanceof HTMLOptGroupElement ? option.parentElement.label : '';
      all.push({
        value: option.value,
        label: option.textContent.trim(),
        key: fold(option.textContent),
        group,
      });
    }
    const empty = Array.from(select.options).find((o) => o.value === '');
    const parentName = select.dataset.comboParent;
    const parent = parentName ? select.form?.elements.namedItem(parentName) : null;

    const box = document.createElement('div');
    box.className = 'combo';
    const input = document.createElement('input');
    input.type = 'text';
    input.id = `${id}-input`;
    input.className = 'combo-input';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', `${id}-list`);
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('translate', 'no');
    // The text field carries "required": a hidden select can't show the browser's message.
    if (select.required) {
      input.required = true;
      select.required = false;
    }
    if (empty && empty.textContent.trim()) input.placeholder = empty.textContent.trim();
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'combo-toggle';
    toggle.tabIndex = -1;
    toggle.setAttribute('aria-label', say.toggle);
    toggle.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    const list = document.createElement('ul');
    list.id = `${id}-list`;
    list.className = 'combo-list';
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    const status = document.createElement('span');
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    box.append(input, toggle, list, status);
    select.after(box);
    select.hidden = true;
    select.tabIndex = -1;
    // The label now names the text field.
    const label =
      select.closest('label') || (select.id && document.querySelector(`label[for="${select.id}"]`));
    if (label) {
      label.htmlFor = input.id;
      if (!label.id) label.id = `${id}-label`;
      list.setAttribute('aria-labelledby', label.id);
    }

    let shown = [];
    let active = -1;
    const pool = () => {
      if (!parent) return all;
      const p = parent.value;
      return p ? all.filter((o) => o.group === p) : [];
    };
    const selected = () =>
      all.find(
        (o) => o.value === select.value && (!parent || !parent.value || o.group === parent.value),
      );
    const sync = () => {
      const s = selected();
      input.value = s ? s.label : '';
      input.disabled = Boolean(parent) && !parent.value && pool().length === 0;
      input.placeholder = input.disabled ? say.first : empty?.textContent.trim() || '';
    };
    const close = () => {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      active = -1;
    };
    const mark = (label, query) => {
      if (!query) return document.createTextNode(label);
      // Highlight where the first word matches, comparing folded text letter by letter.
      const word = query.split(' ')[0];
      const folded = fold(label);
      const at = folded.indexOf(word);
      const span = document.createElement('span');
      if (at < 0 || folded.length !== label.length) {
        span.textContent = label;
        return span;
      }
      const m = document.createElement('mark');
      m.textContent = label.slice(at, at + word.length);
      span.append(label.slice(0, at), m, label.slice(at + word.length));
      return span;
    };
    const render = (query) => {
      const words = query ? query.split(' ') : [];
      const hits = pool().filter((o) => words.every((w) => o.key.includes(w)));
      // Names that start with what was typed come first, then the rest in list order.
      hits.sort(
        (a, b) =>
          Number(!a.key.startsWith(words[0] ?? '')) - Number(!b.key.startsWith(words[0] ?? '')),
      );
      shown = hits.slice(0, LIMIT);
      list.replaceChildren();
      shown.forEach((o, i) => {
        const li = document.createElement('li');
        li.id = `${id}-o${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(o.value === select.value));
        li.setAttribute('translate', 'no');
        li.append(mark(o.label, query));
        li.addEventListener('mousedown', (e) => e.preventDefault());
        li.addEventListener('click', () => choose(o));
        list.append(li);
      });
      if (shown.length === 0) {
        const li = document.createElement('li');
        li.className = 'combo-empty';
        li.textContent = say.none;
        list.append(li);
      } else if (hits.length > shown.length) {
        const li = document.createElement('li');
        li.className = 'combo-more';
        li.textContent = say.more(hits.length - shown.length);
        list.append(li);
      }
      status.textContent = shown.length ? say.results(hits.length) : say.none;
    };
    const highlight = (i) => {
      const items = list.querySelectorAll('[role="option"]');
      items.forEach((el) => el.classList.remove('is-active'));
      active = Math.max(-1, Math.min(i, items.length - 1));
      const el = items[active];
      if (el) {
        el.classList.add('is-active');
        input.setAttribute('aria-activedescendant', el.id);
        el.scrollIntoView({ block: 'nearest' });
      } else input.removeAttribute('aria-activedescendant');
    };
    const open = (query = '') => {
      render(query);
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      const current = shown.findIndex((o) => o.value === select.value);
      highlight(query ? 0 : current);
    };
    const set = (value) => {
      if (select.value === value) return;
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const choose = (o) => {
      input.value = o.label;
      close();
      set(o.value);
    };
    // Leaving the field: an exact name is taken, an empty field clears, anything else goes back
    // to the last choice, so the form never holds a value that isn't on the list.
    const commit = () => {
      const typed = fold(input.value);
      if (!typed) {
        if (empty) set('');
        input.value = '';
      } else {
        const exact = pool().find((o) => o.key === typed);
        if (exact) set(exact.value);
        const s = selected();
        input.value = s ? s.label : '';
      }
      close();
    };

    input.addEventListener('input', () => open(fold(input.value)));
    input.addEventListener('focus', () => input.select());
    input.addEventListener('click', () => (list.hidden ? open('') : close()));
    input.addEventListener('blur', commit);
    toggle.addEventListener('mousedown', (e) => e.preventDefault());
    toggle.addEventListener('click', () => {
      input.focus();
      if (list.hidden) open('');
      else close();
    });
    input.addEventListener('keydown', (e) => {
      const items = list.querySelectorAll('[role="option"]').length;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (list.hidden)
          open(e.altKey ? '' : fold(input.value === selected()?.label ? '' : input.value));
        else highlight(active + 1 < items ? active + 1 : 0);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) open('');
        else highlight(active > 0 ? active - 1 : items - 1);
      } else if (e.key === 'Home' && !list.hidden) {
        e.preventDefault();
        highlight(0);
      } else if (e.key === 'End' && !list.hidden) {
        e.preventDefault();
        highlight(items - 1);
      } else if (e.key === 'Enter') {
        if (!list.hidden && shown[active]) {
          e.preventDefault();
          choose(shown[active]);
        } else if (!list.hidden) {
          e.preventDefault();
          commit();
        }
      } else if (e.key === 'Escape') {
        if (!list.hidden) {
          e.preventDefault();
          const s = selected();
          input.value = s ? s.label : '';
          close();
        } else if (input.value) {
          e.preventDefault();
          input.value = '';
        }
      } else if (e.key === 'Tab' && !list.hidden && shown[active] && fold(input.value)) {
        choose(shown[active]);
      }
    });
    if (parent) {
      parent.addEventListener('change', () => {
        const s = all.find((o) => o.value === select.value);
        if (s && s.group !== parent.value) set('');
        sync();
      });
    }
    select.addEventListener('change', sync);
    // Enter in another field submits the form without a blur: settle the typed name first.
    select.form?.addEventListener('submit', () => {
      if (document.activeElement === input) commit();
    });
    sync();
  }

  // Parents first, so a district list knows its city when it starts.
  const selects = Array.from(document.querySelectorAll('select[data-combo]'));
  selects.sort(
    (a, b) => Number(Boolean(a.dataset.comboParent)) - Number(Boolean(b.dataset.comboParent)),
  );
  for (const select of selects) enhance(select);
})();

// 2earl file picker (2EARL_THEME.md → File picker). One button stands in for the browser's file
// control; once something is chosen the field shows it (a thumbnail for a photo, the name and size
// for anything else), the button turns into "Retake photo" or "Choose another", and only then does
// the form's submit button appear. Without this script the form still works: the button opens the
// file chooser and the submit button is always there.
//
//   <div class="picker" data-picker="photo" data-max-bytes="15728640">
//     <span class="label" id="p1">Photo of the vehicle</span>
//     <ul class="picked" data-picked hidden></ul>
//     <label class="camera"><input type="file" name="photo" accept="image/*" capture="environment"
//       required aria-labelledby="p1"><span class="button" data-pick>Take a photo</span></label>
//   </div>
//   …<button type="submit" data-picker-submit>Upload photo</button>
//
// data-picker is the kind: photo ("Retake photo"), document ("Choose another"), file (a data file
// such as a CSV; "Choose another file") or files (several, optional; "Choose other files"). data-max-bytes and data-max-files are checked before anything
// is sent, so a phone on a slow network doesn't upload 40 MB to hear it was too big. The server
// checks again; this only saves the wait.
(() => {
  const tr = document.documentElement.lang === 'tr';
  const say = {
    again: {
      photo: tr ? 'Yeniden çek' : 'Retake photo',
      document: tr ? 'Başka dosya seç' : 'Choose another',
      file: tr ? 'Başka bir dosya seç' : 'Choose another file',
      files: tr ? 'Başka dosyalar seç' : 'Choose other files',
    },
    tooBig: (mb) =>
      tr
        ? `${mb} MB’tan büyük. Daha küçüğünü seçin.`
        : `Larger than ${mb} MB. Choose a smaller one.`,
    tooMany: (n) => (tr ? `En çok ${n} dosya seçebilirsiniz.` : `Choose at most ${n} files.`),
    sending: tr ? 'Gönderiliyor…' : 'Sending…',
  };
  const size = (bytes) =>
    bytes < 1024 * 1024
      ? `${Math.max(1, Math.round(bytes / 1024))} KB`
      : `${(bytes / 1024 / 1024).toFixed(1).replace('.', tr ? ',' : '.')} MB`;
  const extension = (name) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? '').toUpperCase();

  for (const field of document.querySelectorAll('[data-picker]')) {
    const input = field.querySelector('input[type=file]');
    const list = field.querySelector('[data-picked]');
    const button = field.querySelector('[data-pick]');
    const form = input?.form;
    if (!input || !list || !button || !form) continue;
    const kind = field.dataset.picker || 'document';
    const maxBytes = Number(field.dataset.maxBytes) || Infinity;
    const maxFiles = Number(field.dataset.maxFiles) || (input.multiple ? Infinity : 1);
    const submits = form.querySelectorAll('[data-picker-submit]');
    // The button's icon stays; only its words change (text, never HTML).
    const glyph = button.querySelector('svg');
    const first = button.textContent.trim();
    const primary = !button.classList.contains('secondary');

    const show = () => {
      list.replaceChildren();
      const files = Array.from(input.files || []);
      let problem = '';
      if (files.length > maxFiles) problem = say.tooMany(maxFiles);
      for (const file of files) {
        const li = document.createElement('li');
        const big = file.size > maxBytes;
        if (big) {
          li.className = 'is-error';
          problem ||= say.tooBig(Math.round(maxBytes / 1024 / 1024));
        }
        // The photo itself, drawn small on a canvas: decoded on the phone, never turned into a URL
        // (no blob: in the CSP). What the browser can't decode (HEIC on most) gets a badge.
        const thumb = badge(file);
        li.append(thumb);
        if (file.type.startsWith('image/') && 'createImageBitmap' in window) {
          window
            .createImageBitmap(file, { resizeHeight: 176, resizeQuality: 'medium' })
            .then((bitmap) => {
              const canvas = document.createElement('canvas');
              canvas.width = bitmap.width;
              canvas.height = bitmap.height;
              canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
              bitmap.close();
              canvas.setAttribute('aria-hidden', 'true');
              thumb.replaceWith(canvas);
            })
            .catch(() => {});
        }
        const text = document.createElement('span');
        const name = document.createElement('span');
        name.className = 'picked-name';
        name.textContent = file.name;
        const meta = document.createElement('span');
        meta.className = 'picked-size';
        meta.textContent = size(file.size);
        text.append(name, meta);
        li.append(text);
        list.append(li);
      }
      if (problem) {
        const li = document.createElement('li');
        li.className = 'picked-problem';
        li.setAttribute('role', 'alert');
        li.textContent = problem;
        list.append(li);
      }
      list.hidden = files.length === 0;
      // The browser refuses to send the form while this is set, and says why.
      input.setCustomValidity(problem);
      // Something chosen: the button offers to do it again, quieter, and the submit steps in.
      const chosen = files.length > 0;
      button.replaceChildren(
        ...(glyph ? [glyph, ' '] : []),
        chosen ? (say.again[kind] ?? say.again.document) : first,
      );
      if (primary) button.classList.toggle('secondary', chosen);
      wait();
    };
    const badge = (file) => {
      const b = document.createElement('span');
      b.className = 'picked-badge';
      b.setAttribute('aria-hidden', 'true');
      b.textContent = extension(file.name) || (tr ? 'DOSYA' : 'FILE');
      return b;
    };
    // A required picker hides its form's submit until there is something valid to send.
    const wait = () => {
      if (!input.required) return;
      const ready = (input.files?.length ?? 0) > 0 && input.checkValidity();
      for (const submit of submits) submit.classList.toggle('is-waiting', !ready);
    };
    input.addEventListener('change', show);
    field.addEventListener('dragenter', (event) => {
      event.preventDefault();
      field.classList.add('is-dragover');
    });
    field.addEventListener('dragover', (event) => {
      event.preventDefault();
      field.classList.add('is-dragover');
    });
    field.addEventListener('dragleave', (event) => {
      if (!field.contains(event.relatedTarget)) field.classList.remove('is-dragover');
    });
    field.addEventListener('drop', (event) => {
      event.preventDefault();
      field.classList.remove('is-dragover');
      const dropped = event.dataTransfer?.files;
      if (!dropped?.length) return;
      input.files = dropped;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    form.addEventListener('submit', (event) => {
      if (event.defaultPrevented || !form.checkValidity()) return;
      // One tap, one upload: a slow network invites a second tap.
      for (const submit of submits) {
        submit.dataset.label ??= submit.textContent;
        submit.disabled = true;
        submit.textContent = say.sending;
      }
    });
    // Back from the next page (the browser's page cache): ready to send again.
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) return;
      for (const submit of submits) {
        submit.disabled = false;
        if (submit.dataset.label) submit.textContent = submit.dataset.label;
      }
    });
    if (input.files?.length) show();
    else wait();
  }
})();

// Lightweight floating toast notifications (aria-live="polite").
const showToast = (() => {
  let el = null;
  let timer = 0;
  return (message) => {
    if (!message) return;
    if (!el) {
      el = document.createElement('div');
      el.className = 'ui-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.setAttribute('aria-atomic', 'true');
      document.body.append(el);
    }
    el.textContent = message;
    el.classList.add('is-visible');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      el?.classList.remove('is-visible');
    }, 2200);
  };
})();

// One-click copy for one-time secrets and client IDs (buttons carry data-copy).
(() => {
  if (!window.navigator?.clipboard?.writeText) return;
  const tr = document.documentElement.lang === 'tr';
  const done = tr ? 'Kopyalandı' : 'Copied';
  const toastMsg = tr ? 'Panoya kopyalandı' : 'Copied to clipboard';
  document.addEventListener('click', (event) => {
    const target = event.target;
    const button =
      target && typeof target.closest === 'function' ? target.closest('button[data-copy]') : null;
    if (!button) return;
    const text = button.dataset.copy;
    if (!text) return;
    const label = button.dataset.label || button.textContent || '';
    button.dataset.label = label;
    void window.navigator.clipboard.writeText(text).then(() => {
      button.textContent = done;
      button.classList.add('copied');
      showToast(toastMsg);
      window.clearTimeout(Number(button.dataset.timer || 0));
      button.dataset.timer = String(
        window.setTimeout(() => {
          button.textContent = button.dataset.label || label;
          button.classList.remove('copied');
        }, 1800),
      );
    });
  });
})();

// 2earl theme switcher: Auto (device) / Light / Dark, persisted in localStorage.
(() => {
  const KEY = 'emanet.theme';
  const MODES = ['auto', 'light', 'dark'];
  const tr = document.documentElement.lang === 'tr';
  const labels = {
    auto: tr ? 'Tema: Otomatik' : 'Theme: Auto',
    light: tr ? 'Tema: Açık' : 'Theme: Light',
    dark: tr ? 'Tema: Koyu' : 'Theme: Dark',
  };
  const icons = {
    auto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 7l5 5-5 5"/></svg>',
    light:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  };
  const read = () => {
    try {
      const saved = window.localStorage.getItem(KEY);
      return saved && MODES.includes(saved) ? saved : 'auto';
    } catch {
      return 'auto';
    }
  };
  const apply = (mode) => {
    if (mode === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = mode;
    const isDark =
      mode === 'dark' ||
      (mode === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', isDark ? '#0d0e11' : '#f6f7f9');
    }
  };
  let current = read();
  apply(current);

  const railAccount = document.querySelector('.rail .account');
  if (!railAccount) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-btn';
  const sync = () => {
    btn.setAttribute('aria-label', labels[current]);
    btn.setAttribute('title', labels[current]);
    btn.innerHTML = `${icons[current]}<span>${labels[current]}</span>`;
  };
  btn.addEventListener('click', () => {
    current = MODES[(MODES.indexOf(current) + 1) % MODES.length];
    try {
      window.localStorage.setItem(KEY, current);
    } catch {
      // Private browsing: applies for this view only.
    }
    apply(current);
    sync();
    showToast(labels[current]);
  });
  railAccount.prepend(btn);
  sync();
})();

// Mobile menu drawer: close on Escape or outside tap.
(() => {
  const menu = document.querySelector('.rail .menu');
  if (!menu) return;
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!menu.open) return;
    const target = event.target;
    if (target instanceof window.Node && !target.closest?.('.rail')) {
      menu.open = false;
    }
  });
})();

// Keyboard shortcuts: / focuses search; j and k step through table rows.
(() => {
  const typing = (target) =>
    target instanceof window.HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  for (const link of document.querySelectorAll(
    'table.cases td.c-plate a[href], tbody td:first-child a[href]',
  )) {
    if (!link.hasAttribute('data-row')) link.setAttribute('data-row', '');
  }
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    if (typing(event.target)) return;
    if (event.key === '/') {
      const search =
        document.querySelector('.topbar form[role="search"] input[name="q"]') ||
        document.querySelector('form[role="search"] input[name="q"]');
      if (search) {
        event.preventDefault();
        search.focus();
      }
      return;
    }
    if (event.key !== 'j' && event.key !== 'k') return;
    const rows = Array.from(document.querySelectorAll('a[data-row]'));
    if (rows.length === 0) return;
    event.preventDefault();
    const at = rows.indexOf(document.activeElement);
    const to =
      at === -1
        ? event.key === 'j'
          ? 0
          : rows.length - 1
        : Math.min(rows.length - 1, Math.max(0, at + (event.key === 'j' ? 1 : -1)));
    rows[to].focus();
    rows[to].closest('tr')?.scrollIntoView({ block: 'nearest' });
  });
})();

// Command palette (Cmd+K / Ctrl+K) for quick navigation, status filters, actions, and case lookup.
(() => {
  const navLinks = Array.from(document.querySelectorAll('.rail nav a[href]'));
  const searchForm = document.querySelector('.topbar form[role="search"]');
  if (navLinks.length === 0 && !searchForm) return;
  const tr = document.documentElement.lang === 'tr';
  const fold = (s) =>
    s
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

  if (searchForm) {
    const label = searchForm.querySelector('label');
    if (label && !label.querySelector('.search-kbd')) {
      const kbdBtn = document.createElement('button');
      kbdBtn.type = 'button';
      kbdBtn.className = 'search-kbd';
      kbdBtn.textContent = /Mac|iPhone|iPad/i.test(window.navigator?.platform || '')
        ? '⌘K'
        : 'Ctrl+K';
      kbdBtn.setAttribute(
        'aria-label',
        tr ? 'Komut paletini aç (⌘K)' : 'Open command palette (⌘K)',
      );
      kbdBtn.addEventListener('click', () => openPalette());
      label.append(kbdBtn);
    }
  }

  const items = [];
  for (const a of navLinks) {
    let group = tr ? 'Bölümler' : 'Sections';
    let prev = a.previousElementSibling;
    while (prev) {
      if (prev.classList.contains('group')) {
        group = prev.textContent.trim();
        break;
      }
      prev = prev.previousElementSibling;
    }
    const label = (a.querySelector('span')?.textContent || a.textContent || '').trim();
    const icon = a.querySelector('svg')?.outerHTML || '';
    items.push({
      group,
      label,
      key: fold(`${group} ${label}`),
      icon,
      run: () => {
        if (a.target === '_blank') window.open(a.href, '_blank', 'noopener');
        else window.location.assign(a.href);
      },
    });
  }
  for (const tab of document.querySelectorAll('.tabs a[href]')) {
    const label = tab.textContent.replace(/\s+/g, ' ').trim();
    items.push({
      group: tr ? 'Görünümler' : 'Views',
      label,
      key: fold(label),
      icon: '',
      run: () => window.location.assign(tab.href),
    });
  }
  for (const act of document.querySelectorAll(
    '.page-actions a.button[href], .topbar .tools a.button[href]',
  )) {
    const label = act.textContent.replace(/\s+/g, ' ').trim();
    if (!label) continue;
    items.push({
      group: tr ? 'İşlemler' : 'Actions',
      label,
      key: fold(label),
      icon: act.querySelector('svg')?.outerHTML || '',
      run: () => window.location.assign(act.href),
    });
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'cmd-dialog';
  dialog.setAttribute('closedby', 'any');
  dialog.setAttribute('aria-label', tr ? 'Komut paleti' : 'Command palette');
  dialog.innerHTML = `<div class="cmd-head">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>
      <input type="search" autocomplete="off" spellcheck="false" placeholder="${tr ? 'Sayfaya git veya plaka, şasi no, referans ara…' : 'Jump to page or find plate, VIN, reference…'}">
      <button type="button" class="secondary cmd-close">${tr ? 'Kapat' : 'Esc'}</button>
    </div>
    <ul class="cmd-list" role="listbox"></ul>`;
  document.body.append(dialog);

  if (!('closedBy' in window.HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e)) dialog.close();
    });
  }

  const input = dialog.querySelector('input');
  const list = dialog.querySelector('.cmd-list');
  const closeBtn = dialog.querySelector('.cmd-close');
  let active = 0;
  let visible = [];

  const highlight = (idx) => {
    const els = list.querySelectorAll('[role="option"]');
    els.forEach((el) => el.classList.remove('is-active'));
    if (els.length === 0) {
      active = -1;
      return;
    }
    active = Math.max(0, Math.min(idx, els.length - 1));
    els[active].classList.add('is-active');
    els[active].scrollIntoView({ block: 'nearest' });
  };

  const render = () => {
    const raw = input.value.trim();
    const q = fold(raw);
    const words = q ? q.split(' ') : [];
    const matched = items.filter((item) => words.every((w) => item.key.includes(w)));
    visible = [...matched];
    if (raw.length >= 2 && searchForm) {
      const action = searchForm.getAttribute('action');
      if (action) {
        visible.unshift({
          group: tr ? 'Ara' : 'Search',
          label: tr
            ? `“${raw}” için plaka, şasi no veya referans ara`
            : `Find plate, VIN or reference “${raw}”`,
          sub: '↵',
          key: q,
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
          run: () =>
            window.location.assign(
              `${action}?${new window.URLSearchParams({ q: raw }).toString()}`,
            ),
        });
      }
    }
    list.replaceChildren();
    if (visible.length === 0) {
      const li = document.createElement('li');
      li.className = 'cmd-empty';
      li.textContent = tr ? 'Eşleşen sonuç yok.' : 'No matching command.';
      list.append(li);
      active = -1;
      return;
    }
    let lastGroup = '';
    visible.forEach((item, idx) => {
      if (item.group !== lastGroup) {
        lastGroup = item.group;
        const g = document.createElement('li');
        g.className = 'cmd-group';
        g.textContent = item.group;
        list.append(g);
      }
      const li = document.createElement('li');
      li.className = 'cmd-item';
      li.setAttribute('role', 'option');
      li.innerHTML = `${item.icon}<span></span>${item.sub ? `<span class="cmd-item-sub"><kbd>${item.sub}</kbd></span>` : ''}`;
      li.querySelector('span').textContent = item.label;
      li.addEventListener('click', () => {
        dialog.close();
        item.run();
      });
      li.addEventListener('mouseenter', () => highlight(idx));
      list.append(li);
    });
    highlight(0);
  };

  function openPalette() {
    input.value = '';
    render();
    dialog.showModal();
    input.focus();
  }

  closeBtn.addEventListener('click', () => dialog.close());
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      highlight(active + 1 < visible.length ? active + 1 : 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      highlight(active > 0 ? active - 1 : visible.length - 1);
    } else if (e.key === 'Enter' && visible[active]) {
      e.preventDefault();
      const chosen = visible[active];
      dialog.close();
      chosen.run();
    }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dialog.open) dialog.close();
      else openPalette();
    }
  });
})();

// Batch case confirmation: Select-all checkbox + live selected count + zero-selection guard.
(() => {
  const tr = document.documentElement.lang === 'tr';
  for (const form of document.querySelectorAll('form[action$="/cases/confirm"]')) {
    const boxes = Array.from(form.querySelectorAll('input[type="checkbox"][name="case_ids"]'));
    const submit = form.querySelector('.card-foot button[type="submit"]');
    const foot = form.querySelector('.card-foot');
    if (boxes.length === 0 || !submit || !foot) continue;

    const badge = document.createElement('span');
    badge.className = 'batch-count';
    badge.setAttribute('translate', 'no');
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'secondary batch-clear';
    clearBtn.textContent = tr ? 'Temizle' : 'Clear';
    clearBtn.hidden = true;
    const footActions = foot.querySelector('.foot-actions');
    if (footActions) footActions.prepend(badge, clearBtn);
    else submit.before(badge, clearBtn);

    const pickHeader = form.querySelector('table.cases.selectable thead th.pick');
    let master = null;
    if (pickHeader) {
      master = document.createElement('input');
      master.type = 'checkbox';
      master.setAttribute('aria-label', tr ? 'Tümünü seç' : 'Select all');
      pickHeader.replaceChildren(master);
      master.addEventListener('change', () => {
        for (const box of boxes) box.checked = master.checked;
        sync();
      });
    }

    const sync = () => {
      const n = boxes.filter((b) => b.checked).length;
      submit.disabled = n === 0;
      badge.hidden = n === 0;
      clearBtn.hidden = n === 0;
      badge.textContent = tr ? `${n} seçili` : `${n} selected`;
      if (master) {
        master.checked = n === boxes.length;
        master.indeterminate = n > 0 && n < boxes.length;
      }
    };
    clearBtn.addEventListener('click', () => {
      for (const box of boxes) box.checked = false;
      sync();
      (master || boxes[0])?.focus();
    });
    form.addEventListener('change', sync);
    sync();
  }
})();

// Sortable & interactive data tables (Modern Web Guidance sortable-table + whole-row target).
(() => {
  const tr = document.documentElement.lang === 'tr';
  const collator = new window.Intl.Collator(tr ? 'tr-TR' : 'en', {
    numeric: true,
    sensitivity: 'base',
  });
  const live = document.createElement('div');
  live.className = 'visually-hidden';
  live.setAttribute('role', 'status');
  document.body.append(live);

  for (const wrap of document.querySelectorAll('.table-wrap')) {
    if (!wrap.hasAttribute('tabindex')) wrap.setAttribute('tabindex', '0');
    if (!wrap.hasAttribute('role')) wrap.setAttribute('role', 'region');
    if (!wrap.hasAttribute('aria-label') && !wrap.hasAttribute('aria-labelledby')) {
      const heading = wrap.closest('section.card')?.querySelector('.card-head h2');
      wrap.setAttribute('aria-label', heading?.textContent?.trim() || (tr ? 'Tablo' : 'Table'));
    }
  }

  const parseNumber = (text) => {
    const cleaned = text.replace(/[₺%\s]/g, '');
    if (!/^-?[\d.,]+$/.test(cleaned)) return NaN;
    if (cleaned.includes(',') && cleaned.includes('.')) {
      return Number(
        cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')
          ? cleaned.replace(/\./g, '').replace(',', '.')
          : cleaned.replace(/,/g, ''),
      );
    }
    if (cleaned.includes(',')) {
      const parts = cleaned.split(',');
      return Number(parts[1]?.length === 2 ? cleaned.replace(',', '.') : cleaned.replace(/,/g, ''));
    }
    return Number(cleaned);
  };

  const cellValue = (cell, numeric) => {
    if (!cell) return numeric ? -Infinity : '';
    const time = cell.querySelector('time[datetime]');
    if (time) return time.getAttribute('datetime') || '';
    const raw = cell.textContent.trim();
    if (!numeric) return raw;
    const n = parseNumber(raw);
    return Number.isFinite(n) ? n : -Infinity;
  };

  for (const table of document.querySelectorAll('table')) {
    // The printed document (src/invoice-print.ts) has no controls in it.
    if (table.closest('.print-sheet')) continue;
    const headRow = table.tHead?.rows[0];
    const tbody = table.tBodies[0];
    if (!headRow || !tbody || tbody.rows.length < 2) continue;

    for (const th of Array.from(headRow.cells)) {
      if (th.classList.contains('pick')) continue;
      const label = th.textContent.trim();
      if (!label || th.querySelector('button, input, a')) continue;
      th.classList.add('is-sortable');
      th.setAttribute('scope', 'col');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sort-btn';
      btn.setAttribute('aria-description', tr ? 'Sıralanabilir' : 'Sortable');
      btn.textContent = label;
      th.replaceChildren(btn);
      btn.addEventListener('click', () => {
        const dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
        for (const other of headRow.cells) other.removeAttribute('aria-sort');
        th.setAttribute('aria-sort', dir);
        const factor = dir === 'ascending' ? 1 : -1;
        const idx = th.cellIndex;
        const numeric = th.classList.contains('num');
        const rows = Array.from(tbody.rows).sort((a, b) => {
          const va = cellValue(a.cells[idx], numeric);
          const vb = cellValue(b.cells[idx], numeric);
          if (numeric) return factor * (va - vb);
          return factor * collator.compare(String(va), String(vb));
        });
        for (const row of rows) {
          if (typeof tbody.moveBefore === 'function') tbody.moveBefore(row, null);
          else tbody.appendChild(row);
        }
        live.textContent = tr
          ? `${label} sütununa göre ${dir === 'ascending' ? 'artan' : 'azalan'} sıralandı, ${rows.length} satır`
          : `Sorted by ${label}, ${dir}, ${rows.length} rows`;
      });
    }

    for (const row of Array.from(tbody.rows)) {
      const links = Array.from(row.querySelectorAll('a[href]'));
      if (links.length !== 1) continue;
      const href = links[0].href;
      row.dataset.href = href;
      row.addEventListener('click', (event) => {
        const target = event.target;
        if (target?.closest?.('a, button, input, select, textarea, label, form')) return;
        // The link itself, so whatever handles a click on it (the document viewer) does here too.
        links[0].click();
      });
    }
  }
})();

// One-click copy for <pre> code blocks (/docs/api, API keys).
(() => {
  if (!window.navigator?.clipboard?.writeText) return;
  const tr = document.documentElement.lang === 'tr';
  for (const pre of document.querySelectorAll('pre')) {
    if (pre.closest('.code-wrap')) continue;
    const wrap = document.createElement('div');
    wrap.className = 'code-wrap';
    pre.before(wrap);
    wrap.append(pre);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'secondary code-copy';
    btn.dataset.copy = pre.textContent || '';
    btn.textContent = tr ? 'Kopyala' : 'Copy';
    wrap.append(btn);
  }
})();

// Post-interaction accessible form validation (Modern Web Guidance: forms + validate-input-after-interaction).
(() => {
  const forms = document.querySelectorAll('form[data-validate-form]');
  if (forms.length === 0) return;

  const announcer = document.createElement('div');
  announcer.className = 'visually-hidden';
  announcer.setAttribute('aria-live', 'polite');
  document.body.append(announcer);
  let announceTimer = 0;
  let announcedField = null;

  const linkError = (el, shown) => {
    const errorId = el.dataset?.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const announceError = (el) => {
    const errorId = el.dataset?.error;
    if (!errorId) return;
    const error = document.getElementById(errorId);
    if (!error) return;
    const label = el.labels?.[0]?.textContent?.trim();
    const msg = error.textContent?.replace(/\s+/g, ' ').trim();
    if (!msg) return;
    window.clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    announceTimer = window.setTimeout(() => {
      announcer.textContent = label ? `${label}: ${msg}` : msg;
    }, 500);
  };

  const flagged = new WeakSet();
  const announced = new WeakSet();

  const syncAria = (el, announce = false) => {
    if (!el?.matches?.('input, select, textarea')) return;
    if (el.type === 'hidden' || el.type === 'checkbox' || el.type === 'radio') return;
    const invalid = el.matches(':user-invalid') || el.classList.contains('is-server-invalid');
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        window.clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  };

  for (const form of forms) {
    const controls = form.querySelectorAll('input, select, textarea');
    for (const el of controls) syncAria(el);

    const serverInvalid = form.querySelector('.is-server-invalid');
    if (serverInvalid && typeof serverInvalid.focus === 'function') {
      serverInvalid.focus();
    }

    form.addEventListener('blur', (e) => syncAria(e.target, true), true);
    form.addEventListener('input', (e) => {
      const el = e.target;
      if (el?.classList?.contains('is-server-invalid')) {
        el.classList.remove('is-server-invalid');
        el.closest('.field')?.classList.remove('has-server-error');
      }
      if (el?.hasAttribute?.('aria-invalid')) syncAria(el);
    });
    form.addEventListener('change', (e) => syncAria(e.target, true), true);
    form.addEventListener(
      'invalid',
      (e) => {
        announced.add(e.target);
        syncAria(e.target);
      },
      true,
    );
    form.addEventListener('submit', () => {
      if (!form.checkValidity()) return;
      const submit = form.querySelector('button[type="submit"]');
      if (submit) {
        submit.disabled = true;
        submit.setAttribute('aria-busy', 'true');
      }
    });
  }
})();

// Document viewer: a case's custody documents (links with data-view) open in a dialog over the
// page, one after another. Only where there is room: on a phone the link opens the photo itself,
// where pinching zooms and Back returns. A click with a modifier key still opens a tab.
// Each photo is fetched when it is shown and never ahead: core records every look at a document.
(() => {
  const roomy = window.matchMedia('(min-width: 48rem) and (min-height: 30rem)');
  if (!document.querySelector('a[data-view]')) return;
  const tr = document.documentElement.lang === 'tr';
  const say = {
    prev: tr ? 'Önceki belge' : 'Previous document',
    next: tr ? 'Sonraki belge' : 'Next document',
    zoomIn: tr ? 'Yakınlaştır' : 'Zoom in',
    zoomOut: tr ? 'Sığdır' : 'Fit',
    tab: tr ? 'Yeni sekmede aç' : 'Open in a new tab',
    close: tr ? 'Kapat' : 'Close',
    loading: tr ? 'Yükleniyor…' : 'Loading…',
    failed: tr
      ? 'Bu belge burada gösterilemiyor. Yeni sekmede açmayı deneyin.'
      : 'This document can’t be shown here. Try opening it in a new tab.',
  };
  const svg = (path) =>
    `<svg class="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

  const dialog = document.createElement('dialog');
  dialog.className = 'viewer';
  dialog.setAttribute('closedby', 'any');
  dialog.setAttribute('aria-labelledby', 'viewer-title');
  dialog.innerHTML = `<header class="viewer-head">
      <div class="viewer-name"><h1 id="viewer-title"></h1><p class="hint"></p></div>
      <button type="button" class="secondary" data-viewer="zoom"></button>
      <a class="button secondary" data-viewer="tab" target="_blank" rel="noopener">${svg('<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>')}<span>${say.tab}</span></a>
      <button type="button" class="secondary" data-viewer="close" autofocus>${say.close}</button>
    </header>
    <div class="viewer-body">
      <div class="viewer-stage"></div>
      <p class="viewer-note" role="status"></p>
      <button type="button" class="secondary viewer-step" data-viewer="prev" aria-label="${say.prev}">${svg('<path d="M15 5l-7 7 7 7"/>')}</button>
      <button type="button" class="secondary viewer-step" data-viewer="next" aria-label="${say.next}">${svg('<path d="M9 5l7 7-7 7"/>')}</button>
    </div>`;
  document.body.append(dialog);
  const part = (name) => dialog.querySelector(`[data-viewer="${name}"]`);
  const title = dialog.querySelector('h1');
  const about = dialog.querySelector('.hint');
  const stage = dialog.querySelector('.viewer-stage');
  const note = dialog.querySelector('.viewer-note');
  const [zoom, tab, close, prev, next] = ['zoom', 'tab', 'close', 'prev', 'next'].map(part);

  let links = [];
  let at = 0;
  let img = null;
  let zoomed = false;

  /** How wide the photo is when zoomed: 2.5 times its fitted size, never beyond its own pixels. */
  const zoomWidth = () => Math.min(img.naturalWidth, img.clientWidth * 2.5);

  // `point` is where the photo was clicked, as fractions of it: that spot is kept in view.
  function setZoom(on, point = { x: 0.5, y: 0.5 }) {
    zoomed = on;
    zoom.textContent = on ? say.zoomOut : say.zoomIn;
    if (img) img.style.width = on ? `${zoomWidth()}px` : '';
    stage.classList.toggle('is-zoomed', on);
    if (on) {
      // Focusable, so the arrow keys move around the photo.
      stage.tabIndex = 0;
      stage.scrollLeft = point.x * stage.scrollWidth - stage.clientWidth / 2;
      stage.scrollTop = point.y * stage.scrollHeight - stage.clientHeight / 2;
    } else stage.removeAttribute('tabindex');
  }

  function show(index) {
    at = index;
    const link = links[at];
    title.textContent = link.textContent.trim();
    const taken = link.closest('tr')?.querySelector('time')?.textContent.trim();
    about.textContent = [taken, `${at + 1} / ${links.length}`].filter(Boolean).join(' · ');
    tab.href = link.href;
    prev.hidden = next.hidden = links.length < 2;
    // Not `disabled`: that would drop the focus of someone stepping with the keyboard.
    prev.setAttribute('aria-disabled', String(at === 0));
    next.setAttribute('aria-disabled', String(at === links.length - 1));
    setZoom(false);
    zoom.hidden = true;
    note.textContent = say.loading;
    const photo = document.createElement('img');
    img = photo;
    photo.alt = title.textContent;
    photo.addEventListener('load', () => {
      if (img !== photo) return;
      note.textContent = '';
      photo.classList.add('is-ready');
      zoom.hidden = zoomWidth() < photo.clientWidth * 1.1;
      stage.classList.toggle('can-zoom', !zoom.hidden);
    });
    photo.addEventListener('error', () => {
      if (img !== photo) return;
      photo.remove();
      note.textContent = say.failed;
    });
    photo.addEventListener('click', (e) => {
      if (zoom.hidden) return;
      const r = photo.getBoundingClientRect();
      setZoom(!zoomed, {
        x: (e.clientX - r.left) / r.width,
        y: (e.clientY - r.top) / r.height,
      });
    });
    stage.classList.remove('can-zoom');
    stage.replaceChildren(photo);
    photo.src = link.href;
  }

  const step = (by) => {
    if (links[at + by]) show(at + by);
  };

  document.addEventListener('click', (e) => {
    const link = e.target?.closest?.('a[data-view]');
    if (!link || e.defaultPrevented || !roomy.matches) return;
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    // Read now: the table may have been sorted since.
    links = Array.from(document.querySelectorAll('a[data-view]'));
    dialog.showModal();
    show(links.indexOf(link));
  });
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  zoom.addEventListener('click', () => setZoom(!zoomed));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    // Stops a photo still on its way.
    img?.removeAttribute('src');
    img = null;
    stage.replaceChildren();
    note.textContent = '';
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // The page's own shortcuts (j, k, /) are for the page underneath.
    e.stopPropagation();
    if (zoomed) return;
    if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
  });

  // Safari has no closedby yet: a press and release outside closes.
  if (!('closedBy' in window.HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e)) dialog.close();
    });
  }
})();

// One-click print buttons (data-print) without inline onclick handlers (strict CSP).
(() => {
  document.addEventListener('click', (event) => {
    const target = event.target;
    const button =
      target && typeof target.closest === 'function' ? target.closest('button[data-print]') : null;
    if (!button) return;
    window.print();
  });
})();

// Active Table of Contents scroll-spy on /docs/api.
(() => {
  const toc = document.querySelector('.docs .toc');
  if (!toc || !('IntersectionObserver' in window)) return;
  const links = Array.from(toc.querySelectorAll('a[href^="#"]'));
  const byId = new Map();
  const targets = [];
  for (const a of links) {
    const id = a.getAttribute('href')?.slice(1);
    if (!id) continue;
    const el = document.getElementById(id);
    if (!el) continue;
    byId.set(id, a);
    targets.push(el);
  }
  if (targets.length === 0) return;
  let current = '';
  const mark = (id) => {
    if (!id || id === current) return;
    current = id;
    for (const a of links) a.classList.remove('is-active');
    const active = byId.get(id);
    if (active) active.classList.add('is-active');
  };
  const observer = new window.IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]?.target?.id) mark(visible[0].target.id);
    },
    { rootMargin: '-12% 0px -70% 0px', threshold: 0 },
  );
  for (const t of targets) observer.observe(t);
})();
