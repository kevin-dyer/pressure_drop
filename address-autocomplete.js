(() => {
  const form = document.querySelector('#shipping-form');
  const search = document.querySelector('#ship-search');
  const selection = document.querySelector('#address-selection');
  const list = document.querySelector('#address-suggestions');
  const message = document.querySelector('#address-search-message');
  const fields = {
    street1: document.querySelector('#ship-street1'),
    city: document.querySelector('#ship-city'),
    state: document.querySelector('#ship-state'),
    zip: document.querySelector('#ship-zip')
  };
  let suggestions = [];
  let active = -1;
  let timer;
  let controller;
  let version = 0;

  function closeList() {
    list.replaceChildren();
    list.hidden = true;
    search.setAttribute('aria-expanded', 'false');
    search.removeAttribute('aria-activedescendant');
    active = -1;
  }

  function invalidateSelection() {
    selection.value = '';
    Object.values(fields).forEach((field) => { field.value = ''; });
    document.querySelector('#ship-street2').value = '';
    search.setCustomValidity('Select an address from the suggestions.');
  }

  function select(index) {
    const item = suggestions[index];
    if (!item) return;
    version += 1;
    clearTimeout(timer);
    if (controller) controller.abort();
    search.value = item.label;
    selection.value = item.id;
    for (const [name, field] of Object.entries(fields)) field.value = item[name];
    search.setCustomValidity('');
    closeList();
    message.textContent = 'Address selected.';
    form.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function activate(index) {
    active = index;
    [...list.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
    const option = list.children[index];
    search.setAttribute('aria-activedescendant', option.id);
    option.scrollIntoView({ block: 'nearest' });
  }

  function show(items) {
    suggestions = items;
    closeList();
    if (!items.length) {
      message.textContent = 'No complete US addresses found. Try a more specific search.';
      return;
    }
    items.forEach((item, index) => {
      const option = document.createElement('li');
      option.id = `address-option-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.textContent = item.label;
      option.addEventListener('click', () => select(index));
      list.append(option);
    });
    list.hidden = false;
    search.setAttribute('aria-expanded', 'true');
    message.textContent = `${items.length} address suggestions available.`;
  }

  search.setCustomValidity('Select an address from the suggestions.');
  function queueSearch() {
    version += 1;
    const currentVersion = version;
    clearTimeout(timer);
    if (controller) controller.abort();
    closeList();
    message.textContent = '';
    const query = search.value.trim();
    if (query.length < 4) return;
    timer = setTimeout(async () => {
      controller = new AbortController();
      message.textContent = 'Searching addresses…';
      try {
        const response = await fetch('/api/address-suggestions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query }),
          signal: controller.signal
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Address search is unavailable. Please try again.');
        if (!Array.isArray(result.suggestions)) throw new Error('Address search returned an invalid response.');
        if (currentVersion === version) show(result.suggestions);
      } catch (error) {
        if (currentVersion === version && error.name !== 'AbortError') message.textContent = error.message;
      }
    }, 300);
  }

  search.addEventListener('input', () => {
    invalidateSelection();
    queueSearch();
  });
  search.addEventListener('focus', () => {
    if (!selection.value) queueSearch();
  });
  // Keeps focus in the search field while clicking an option or the list's scrollbar.
  list.addEventListener('mousedown', (event) => event.preventDefault());

  search.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      version += 1;
      clearTimeout(timer);
      if (controller) controller.abort();
      closeList();
      message.textContent = '';
    } else if (!list.hidden && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      activate(event.key === 'ArrowDown' ? (active + 1) % suggestions.length : (active <= 0 ? suggestions.length - 1 : active - 1));
    } else if (!list.hidden && event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      select(active);
    }
  });
  search.addEventListener('blur', () => {
    version += 1;
    clearTimeout(timer);
    if (controller) controller.abort();
    closeList();
    if (!selection.value) message.textContent = '';
  });
})();
