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
      image.src = `assets/products/${product.images[0]}.webp`;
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
          image.src = `assets/products/${product.images[currentImage]}.webp`;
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

    const price = document.createElement('strong');
    price.className = 'catalog-price';
    price.textContent = currency.format(product.variants[0].price);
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
        price.textContent = currency.format(product.variants[Number(variantSelect.value)].price);
      });
      card.append(variantLabel, variantSelect);
    }

    const priceLabel = document.createElement('span');
    priceLabel.className = 'catalog-price-label';
    priceLabel.textContent = 'EXPORTED PRICE';
    const link = document.createElement('a');
    link.className = 'product-link';
    link.href = product.url;
    link.textContent = product.url.endsWith('/s/shop') ? 'Visit current store ↗' : 'View current listing ↗';
    card.append(priceLabel, price, link);
    catalogGrid.append(card);
  });
}

catalogFilter.addEventListener('change', renderCatalog);
renderCatalog();

const loadVideo = document.querySelector('#load-video');
if (location.protocol === 'file:') {
  loadVideo.disabled = true;
  loadVideo.textContent = 'Embedded video requires an HTTP(S) preview. Use the YouTube link below.';
} else {
  loadVideo.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = 'https://www.youtube-nocookie.com/embed/0-afERlnXUw';
    frame.title = 'King Tubby RO Unit for wine filtration';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    frame.allowFullscreen = true;
    loadVideo.replaceWith(frame);
  });
}
