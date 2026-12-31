const catalog = [];

async function loadCatalog() {
  const response = await fetch('/api/catalog', { cache: 'no-store' });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Unable to load the catalog.');
  if (!Array.isArray(result.products)) throw new Error('The catalog response is invalid.');
  catalog.splice(0, catalog.length, ...result.products);
}

function productImagePath(image) {
  return image;
}

function availability(variant) {
  if (variant.stockStatus === 'tracked') return variant.stock > 0 ? `${variant.stock} in stock` : 'Out of stock';
  return variant.stockStatus === 'untracked' ? '' : 'Availability unknown; contact us to confirm';
}
