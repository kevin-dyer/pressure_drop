const itemsContainer = document.querySelector('#cart-items');
const cartMessage = document.querySelector('#cart-message');
const checkoutMessage = document.querySelector('#checkout-message');
const subtotal = document.querySelector('#subtotal');
const checkoutButton = document.querySelector('#checkout-button');
const checkoutForm = document.querySelector('#checkout-form');
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function renderCart() {
  itemsContainer.replaceChildren();
  cartMessage.textContent = '';
  try {
    const items = readCart();
    let total = 0;
    let valid = items.length > 0;
    if (!items.length) cartMessage.textContent = 'Your test cart is empty.';
    items.forEach((item, index) => {
      const product = catalog.find((entry) => entry.name === item.name);
      const variant = product && !product.quoteOnly && product.variants.find((entry) => entry.name === item.variant);
      if (!variant) valid = false;
      else total += variant.price * item.quantity;
      const row = document.createElement('article');
      row.className = 'cart-item';
      const title = document.createElement('h2');
      title.textContent = item.name;
      const option = document.createElement('p');
      option.textContent = `${item.variant} · ${variant ? money.format(variant.price) + ' each' : 'Unavailable'}`;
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
      row.append(title, option, controls);
      itemsContainer.append(row);
    });
    if (!valid && items.length) cartMessage.textContent = 'Remove unavailable items before checkout.';
    subtotal.textContent = money.format(total);
    checkoutButton.disabled = !valid;
  } catch (error) {
    cartMessage.textContent = `Unable to read cart: ${error.message} Use Clear test cart to start again.`;
    checkoutButton.disabled = true;
  }
}

document.querySelector('#clear-cart').addEventListener('click', () => {
  try { saveCart([]); renderCart(); }
  catch (error) { cartMessage.textContent = `Unable to clear cart: ${error.message}`; }
});
window.addEventListener('storage', renderCart);
checkoutForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  checkoutButton.disabled = true;
  checkoutMessage.textContent = 'Requesting a test shipping quote…';
  try {
    const address = Object.fromEntries(new FormData(checkoutForm));
    const response = await fetch('/api/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: readCart(), address })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to start checkout.');
    const destination = new URL(result.url);
    if (destination.protocol !== 'https:' || destination.hostname !== 'checkout.stripe.com') throw new Error('Invalid Stripe checkout URL.');
    location.assign(destination.href);
  } catch (error) {
    checkoutMessage.textContent = `Test checkout could not start: ${error.message}`;
    checkoutButton.disabled = false;
  }
});
renderCart();
if (new URLSearchParams(location.search).get('checkout') === 'cancelled') checkoutMessage.textContent = 'Test checkout was cancelled; your cart is unchanged.';
