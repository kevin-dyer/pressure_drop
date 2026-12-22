const container = document.querySelector('#product-content');
const product = catalog.find((item) => item.name === new URLSearchParams(location.search).get('item'));
const formatPrice = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

if (!product) {
  container.textContent = 'This product could not be found. Return to the catalog to choose an item.';
} else {
  document.title = `${product.name} | Pressure Drop Filtration`;
  const layout = document.createElement('div');
  layout.className = 'detail-layout';
  const visual = document.createElement('div');
  visual.className = 'detail-visual';
  const gallery = document.createElement('div');
  gallery.className = 'detail-image';
  if (product.images && product.images.length) {
    let active = 0;
    const image = document.createElement('img');
    const updateImage = () => {
      image.src = productImagePath(product.images[active]);
      image.alt = `${product.name}, reference image ${active + 1} of ${product.images.length}`;
    };
    updateImage();
    gallery.append(image);
    if (product.images.length > 1) {
      const controls = document.createElement('div');
      controls.className = 'gallery-controls';
      const previous = document.createElement('button');
      const count = document.createElement('span');
      const next = document.createElement('button');
      previous.type = next.type = 'button';
      previous.textContent = '←';
      next.textContent = '→';
      previous.setAttribute('aria-label', 'Previous product image');
      next.setAttribute('aria-label', 'Next product image');
      count.setAttribute('aria-live', 'polite');
      const update = () => { updateImage(); count.textContent = `${active + 1} / ${product.images.length}`; };
      previous.addEventListener('click', () => { active = (active + product.images.length - 1) % product.images.length; update(); });
      next.addEventListener('click', () => { active = (active + 1) % product.images.length; update(); });
      update();
      controls.append(previous, count, next);
      gallery.append(controls);
    }
  } else {
    gallery.textContent = 'PRODUCT PHOTO COMING SOON';
  }
  visual.append(gallery);
  if (product.imageNotice) {
    const notice = document.createElement('p');
    notice.className = 'detail-image-notice';
    notice.textContent = product.imageNotice;
    visual.append(notice);
  }
  const info = document.createElement('div');
  info.className = 'detail-info';
  const category = document.createElement('div');
  category.className = 'section-label';
  category.textContent = product.category.toUpperCase();
  const title = document.createElement('h1');
  title.textContent = product.name;
  const description = document.createElement('p');
  description.textContent = product.description;
  info.append(category, title, description);
  if (product.quoteOnly) {
    const contact = document.createElement('a');
    contact.className = 'button button-dark detail-contact';
    contact.href = product.url;
    contact.textContent = 'Contact us for pricing →';
    info.append(contact);
  } else {
    let selectedVariant = product.variants[0];
    const price = document.createElement('strong');
    price.className = 'detail-price';
    price.setAttribute('aria-live', 'polite');
    price.textContent = formatPrice.format(selectedVariant.price);
    if (product.variants.length > 1) {
      const label = document.createElement('label');
      label.htmlFor = 'product-option';
      label.textContent = 'Option';
      const select = document.createElement('select');
      select.id = 'product-option';
      product.variants.forEach((variant, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = variant.name;
        select.append(option);
      });
      select.addEventListener('change', () => {
        selectedVariant = product.variants[Number(select.value)];
        price.textContent = formatPrice.format(selectedVariant.price);
      });
      info.append(label, select);
    }
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'button button-dark';
    add.textContent = 'Add to test cart →';
    const status = document.createElement('p');
    status.className = 'cart-status';
    status.setAttribute('role', 'status');
    add.addEventListener('click', () => {
      try {
        const items = readCart();
        const variant = selectedVariant.name;
        const existing = items.find((item) => item.name === product.name && item.variant === variant);
        if (existing && existing.quantity >= 10) throw new Error('The test cart limit is 10 of each option.');
        if (existing) existing.quantity += 1;
        else items.push({ name: product.name, variant, quantity: 1 });
        saveCart(items);
        status.textContent = 'Added to your test cart. No real purchase will be made.';
      } catch (error) {
        console.error('Unable to add to cart:', error);
        status.textContent = `Unable to add to cart: ${error.message}`;
      }
    });
    info.append(price, add, status);
  }
  const detailsTitle = document.createElement('h2');
  detailsTitle.textContent = 'Details';
  const details = document.createElement('ul');
  product.details.forEach((detail) => { const li = document.createElement('li'); li.textContent = detail; details.append(li); });
  const note = document.createElement('p');
  note.className = 'detail-note';
  note.textContent = 'Test store only. Prices and availability must be confirmed before live sales.';
  info.append(note, detailsTitle, details);
  if (!product.quoteOnly) {
    const original = document.createElement('a');
    original.className = 'inline-link';
    original.href = product.url;
    original.textContent = product.priceLabel ? 'Contact us about this item ↗' : 'View the current Square listing ↗';
    info.append(original);
  }
  layout.append(visual, info);
  container.append(layout);
}
