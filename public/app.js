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
