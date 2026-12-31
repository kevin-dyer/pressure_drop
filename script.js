const catalogGrid = document.querySelector('#catalog-grid');
const catalogFilter = document.querySelector('#catalog-filter');
const catalogCount = document.querySelector('#catalog-count');
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function renderCatalog() {
  const products = catalog.filter((product) => catalogFilter.value === 'all' || product.category === catalogFilter.value);
  catalogGrid.replaceChildren();
  catalogCount.textContent = `${products.length} ${products.length === 1 ? 'product' : 'products'}`;

  products.forEach((product, index) => {
    const card = document.createElement('article');
    card.className = 'catalog-card';

    const gallery = document.createElement('div');
    gallery.className = 'catalog-gallery';
    if (product.images && product.images.length) {
      const image = document.createElement('img');
      image.loading = 'lazy';
      image.src = productImagePath(product.images[0]);
      image.alt = `${product.name}, photo 1 of ${product.images.length}`;
      gallery.append(image);

      if (product.images.length > 1) {
        let currentImage = 0;
        const controls = document.createElement('div');
        controls.className = 'gallery-controls';
        const previous = document.createElement('button');
        previous.type = 'button';
        previous.textContent = '←';
        previous.setAttribute('aria-label', `Previous photo of ${product.name}`);
        const count = document.createElement('span');
        count.setAttribute('aria-live', 'polite');
        const next = document.createElement('button');
        next.type = 'button';
        next.textContent = '→';
        next.setAttribute('aria-label', `Next photo of ${product.name}`);
        const updateImage = () => {
          image.src = productImagePath(product.images[currentImage]);
          image.alt = `${product.name}, photo ${currentImage + 1} of ${product.images.length}`;
          count.textContent = `${currentImage + 1} / ${product.images.length}`;
        };
        previous.addEventListener('click', () => {
          currentImage = (currentImage + product.images.length - 1) % product.images.length;
          updateImage();
        });
        next.addEventListener('click', () => {
          currentImage = (currentImage + 1) % product.images.length;
          updateImage();
        });
        updateImage();
        controls.append(previous, count, next);
        gallery.append(controls);
      }
    } else {
      gallery.classList.add('gallery-placeholder');
      gallery.textContent = 'PRODUCT PHOTO COMING SOON';
    }

    if (product.imageNotice) {
      const notice = document.createElement('span');
      notice.className = 'gallery-notice';
      notice.textContent = product.imageNotice;
      gallery.append(notice);
    }

    const label = document.createElement('span');
    label.className = 'catalog-category';
    label.textContent = product.category;

    const title = document.createElement('h3');
    title.textContent = product.name;
    const description = document.createElement('p');
    description.textContent = product.description;

    const price = document.createElement(product.quoteOnly ? 'a' : 'strong');
    price.className = 'catalog-price';
    if (product.quoteOnly) {
      price.href = product.url;
      price.textContent = 'Contact us for pricing ↗';
    } else {
      price.textContent = product.variants[0].price === null ? 'Contact us for pricing' : currency.format(product.variants[0].price);
    }
    price.setAttribute('aria-live', 'polite');

    card.append(gallery, label, title, description);
    if (product.variants.length > 1) {
      const variantLabel = document.createElement('label');
      const variantSelect = document.createElement('select');
      variantSelect.id = `variant-${index}`;
      variantLabel.htmlFor = variantSelect.id;
      variantLabel.textContent = 'Option';
      product.variants.forEach((variant, variantIndex) => {
        const option = document.createElement('option');
        option.value = String(variantIndex);
        option.textContent = variant.name;
        variantSelect.append(option);
      });
      variantSelect.addEventListener('change', () => {
        const selected = product.variants[Number(variantSelect.value)];
        price.textContent = selected.price === null ? 'Contact us for pricing' : currency.format(selected.price);
      });
      card.append(variantLabel, variantSelect);
    }

    const priceLabel = document.createElement('span');
    priceLabel.className = 'catalog-price-label';
    priceLabel.textContent = product.quoteOnly ? 'PRICING' : 'SQUARE PRICE';
    const link = document.createElement('a');
    link.className = 'product-link';
    link.href = `product.html?item=${encodeURIComponent(product.name)}`;
    link.textContent = 'View product details ↗';
    link.setAttribute('aria-label', `View details for ${product.name}`);
    card.append(priceLabel, price, link);
    catalogGrid.append(card);
  });
}

catalogFilter.addEventListener('change', renderCatalog);
catalogCount.textContent = 'Loading products…';
loadCatalog().then(renderCatalog).catch((error) => {
  catalogCount.textContent = `Unable to load products: ${error.message}`;
});
