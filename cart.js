const itemsContainer = document.querySelector('#cart-items');
const cartMessage = document.querySelector('#cart-message');
const subtotal = document.querySelector('#subtotal');
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const checkoutButton = document.querySelector('#checkout');
const shippingForm = document.querySelector('#shipping-form');
const quoteButton = document.querySelector('#get-quote');
const checkoutMessage = document.querySelector('#checkout-message');
let catalogLoaded = false;
let cartValid = false;
let quotedTotal = null;
let quoteVersion = 0;

function clearQuote() {
  quoteVersion += 1;
  quotedTotal = null;
  checkoutButton.disabled = true;
  quoteButton.disabled = !cartValid;
  checkoutMessage.textContent = '';
  for (const id of ['#shipping-cost', '#tax-cost', '#order-total']) document.querySelector(id).textContent = '—';
}

async function requestCheckout(extra) {
  const fields = Object.fromEntries(new FormData(shippingForm));
  const { addressSelection, ...address } = fields;
  const response = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: readCart(), address, addressSelection, ...extra })
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Unable to start checkout.');
  return result;
}

function renderCart() {
  itemsContainer.replaceChildren();
  cartMessage.textContent = '';
  cartValid = false;
  clearQuote();
  try {
    const items = readCart();
    let total = 0;
    let valid = items.length > 0 && catalogLoaded;
    if (!items.length) cartMessage.textContent = 'Your cart is empty.';
    items.forEach((item, index) => {
      const product = catalog.find((entry) => entry.name === item.name);
      const variant = product && !product.quoteOnly && product.variants.find((entry) => entry.name === item.variant);
      if (!variant || variant.price === null || (variant.stockStatus === 'tracked' && item.quantity > variant.stock)) valid = false;
      else total += variant.price * item.quantity;
      const row = document.createElement('article');
      row.className = 'cart-item';
      const thumbnail = document.createElement('div');
      thumbnail.className = 'cart-item-image';
      if (product && product.images && product.images.length) {
        const image = document.createElement('img');
        image.src = productImagePath(product.images[0]);
        image.alt = '';
        image.loading = 'lazy';
        thumbnail.append(image);
      } else {
        thumbnail.textContent = 'PHOTO COMING SOON';
      }
      const details = document.createElement('div');
      details.className = 'cart-item-details';
      const title = document.createElement('h2');
      title.textContent = item.name;
      const option = document.createElement('p');
      const optionDetails = variant && variant.price !== null
        ? [money.format(variant.price) + ' each', availability(variant)].filter(Boolean).join(' · ')
        : catalogLoaded ? 'Unavailable' : 'Catalog unavailable';
      option.textContent = `${item.variant} · ${optionDetails}`;
      const controls = document.createElement('div');
      controls.className = 'cart-controls';
      const label = document.createElement('label');
      label.textContent = 'Quantity';
      const quantity = document.createElement('input');
      quantity.type = 'number';
      quantity.min = '1';
      quantity.max = '10';
      quantity.required = true;
      quantity.value = String(item.quantity);
      quantity.setAttribute('aria-label', `Quantity for ${item.name}, ${item.variant}`);
      quantity.addEventListener('change', () => {
        const value = Number(quantity.value);
        if (!quantity.validity.valid || !Number.isInteger(value)) {
          cartMessage.textContent = 'Enter a whole quantity from 1 to 10.';
          quantity.value = String(item.quantity);
          return;
        }
        try {
          const current = readCart();
          current[index].quantity = value;
          saveCart(current);
          renderCart();
        } catch (error) { cartMessage.textContent = `Unable to update the cart: ${error.message}`; }
      });
      label.append(quantity);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'text-button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${item.name}, ${item.variant}`);
      remove.addEventListener('click', () => {
        try {
          const current = readCart();
          current.splice(index, 1);
          saveCart(current);
          renderCart();
        } catch (error) { cartMessage.textContent = `Unable to update the cart: ${error.message}`; }
      });
      controls.append(label, remove);
      details.append(title, option, controls);
      row.append(thumbnail, details);
      itemsContainer.append(row);
    });
    if (!valid && items.length && catalogLoaded) cartMessage.textContent = 'Remove unavailable items or reduce quantities to the available stock.';
    subtotal.textContent = valid || !items.length ? money.format(total) : 'Unavailable';
    cartValid = valid;
    quoteButton.disabled = !valid;
  } catch (error) {
    cartMessage.textContent = `Unable to read cart: ${error.message} Use Clear cart to start again.`;
  }
}

document.querySelector('#clear-cart').addEventListener('click', () => {
  try { saveCart([]); renderCart(); }
  catch (error) { cartMessage.textContent = `Unable to clear cart: ${error.message}`; }
});
shippingForm.addEventListener('input', clearQuote);
shippingForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearQuote();
  const version = quoteVersion;
  quoteButton.disabled = true;
  checkoutMessage.textContent = 'Getting shipping and tax…';
  try {
    const { totals } = await requestCheckout({ preview: true });
    if (version !== quoteVersion) return;
    quotedTotal = totals.total;
    document.querySelector('#shipping-cost').textContent = money.format(totals.shipping / 100);
    document.querySelector('#tax-cost').textContent = money.format(totals.tax / 100);
    document.querySelector('#order-total').textContent = money.format(totals.total / 100);
    checkoutMessage.textContent = '';
    checkoutButton.disabled = false;
  } catch (error) {
    if (version !== quoteVersion) return;
    checkoutMessage.textContent = error.message;
  }
  quoteButton.disabled = !cartValid;
});
checkoutButton.addEventListener('click', async () => {
  checkoutButton.disabled = true;
  checkoutMessage.textContent = 'Opening Square checkout…';
  try {
    const { url } = await requestCheckout({ expectedTotal: quotedTotal });
    location.assign(url);
  } catch (error) {
    clearQuote();
    checkoutMessage.textContent = error.message;
  }
});
window.addEventListener('storage', renderCart);
// Restore the button when returning from Square with the Back button.
window.addEventListener('pageshow', (event) => { if (event.persisted) renderCart(); });
cartMessage.textContent = 'Loading cart…';
loadCatalog().then(() => { catalogLoaded = true; renderCart(); }).catch((error) => {
  renderCart();
  cartMessage.textContent = `Unable to load current product data: ${error.message}`;
});
