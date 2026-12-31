const curated = require('./catalog');

class SquareCatalogError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SquareCatalogError';
  }
}

function atLocation(object, location) {
  return object.present_at_all_locations === false
    ? (object.present_at_location_ids || []).includes(location)
    : !(object.absent_at_location_ids || []).includes(location);
}

async function squareRequest(path, { token, fetcher, method = 'GET', body }) {
  const response = await fetcher(`https://connect.squareup.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Square-Version': '2026-11-18',
      'Content-Type': 'application/json'
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    console.error(`Square catalog request failed (HTTP ${response.status}).`);
    throw new SquareCatalogError('Square catalog or inventory is unavailable. Please try again later.');
  }
  const result = await response.json();
  if (result.errors && result.errors.length) throw new SquareCatalogError('Square catalog or inventory is unavailable. Please try again later.');
  return result;
}

async function fetchSquareCatalog({ token, location, fetcher = fetch }) {
  if (!token || !location) throw new SquareCatalogError('Square catalog is not configured.');
  const objects = [];
  let cursor;
  do {
    const query = new URLSearchParams({ types: 'ITEM,CATEGORY,IMAGE,MODIFIER_LIST,MODIFIER,DISCOUNT,TAX' });
    if (cursor) query.set('cursor', cursor);
    const page = await squareRequest(`/v2/catalog/list?${query}`, { token, fetcher });
    if (page.objects !== undefined && !Array.isArray(page.objects)) throw new SquareCatalogError('Square returned an invalid catalog response.');
    objects.push(...(page.objects || []));
    cursor = page.cursor;
  } while (cursor);

  const allowed = new Map(curated.map((item) => [item.name, item]));
  const items = objects.filter((object) => object.type === 'ITEM' && !object.is_deleted &&
    object.item_data && !object.item_data.is_archived && allowed.has(object.item_data.name) && atLocation(object, location));
  if (new Set(items.map((item) => item.item_data.name)).size !== items.length) {
    throw new SquareCatalogError('Square has duplicate names for a storefront product. Resolve the duplicate before displaying the catalog.');
  }
  const order = new Map(curated.map((item, index) => [item.name, index]));
  items.sort((a, b) => order.get(a.item_data.name) - order.get(b.item_data.name));
  const variations = items.flatMap((object) => (object.item_data.variations || [])
    .filter((variation) => variation.type === 'ITEM_VARIATION' && !variation.is_deleted &&
      variation.item_variation_data?.sellable !== false && atLocation(variation, location)));
  const counts = new Map();
  for (let index = 0; index < variations.length; index += 1000) {
    const ids = variations.slice(index, index + 1000).map((variation) => variation.id);
    let inventoryCursor;
    do {
      const body = { catalog_object_ids: ids, location_ids: [location], states: ['IN_STOCK'] };
      if (inventoryCursor) body.cursor = inventoryCursor;
      const page = await squareRequest('/v2/inventory/counts/batch-retrieve', {
        token, fetcher, method: 'POST', body
      });
      if (page.counts !== undefined && !Array.isArray(page.counts)) throw new SquareCatalogError('Square returned an invalid inventory response.');
      for (const count of page.counts || []) {
        if (count.location_id !== location || count.state !== 'IN_STOCK' || !ids.includes(count.catalog_object_id)) continue;
        const quantity = Number(count.quantity);
        if (!counts.has(count.catalog_object_id) && typeof count.quantity === 'string' && count.quantity.trim() && Number.isFinite(quantity) && quantity >= 0) {
          counts.set(count.catalog_object_id, quantity);
        }
      }
      inventoryCursor = page.cursor;
    } while (inventoryCursor);
  }
  const images = new Map(objects.filter((object) => object.type === 'IMAGE' && !object.is_deleted)
    .map((object) => [object.id, object.image_data?.url]));
  return items.map((item) => {
    const data = item.item_data;
    const original = allowed.get(data.name);
    const productVariations = variations.filter((variation) => (data.variations || []).some((entry) => entry.id === variation.id));
    const mapped = productVariations.map((variation) => {
      const detail = variation.item_variation_data || {};
      const override = (detail.location_overrides || []).find((entry) => entry.location_id === location) || {};
      const price = override.price_money || detail.price_money;
      const tracking = override.track_inventory ?? detail.track_inventory ?? false;
      return {
        id: variation.id,
        name: detail.name || 'Regular',
        price: (override.pricing_type ?? detail.pricing_type) !== 'VARIABLE_PRICING' && price &&
          price.currency === 'USD' && Number.isSafeInteger(price.amount) && price.amount >= 0 ? price.amount / 100 : null,
        stock: tracking === true && counts.has(variation.id) ? counts.get(variation.id) : null,
        stockStatus: tracking === false ? 'untracked' : counts.has(variation.id) && tracking === true ? 'tracked' : 'unknown'
      };
    });
    return {
      id: item.id,
      name: data.name,
      category: original.category,
      description: original.description,
      details: original.details,
      images: (data.image_ids || []).map((id) => images.get(id))
        .filter((url) => typeof url === 'string' && /^https:\/\//i.test(url)),
      url: 'contact.html',
      quoteOnly: !mapped.some((variation) => variation.price !== null),
      variants: mapped
    };
  });
}

module.exports = { SquareCatalogError, fetchSquareCatalog };
