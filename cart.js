const itemsContainer = document.querySelector('#cart-items');
const cartMessage = document.querySelector('#cart-message');
const checkoutMessage = document.querySelector('#checkout-message');
const subtotal = document.querySelector('#subtotal');
const checkoutButton = document.querySelector('#checkout-button');
const checkoutForm = document.querySelector('#checkout-form');
const stripeContainer = document.querySelector('#stripe-checkout-form');
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
let checkoutAttempt = 0;
let stripeForm;
let cartIsValid = false;

function invalidateCheckout() {
  checkoutAttempt += 1;
  if (stripeForm) {
    stripeForm.destroy();
    stripeForm = undefined;
  }
  checkoutMessage.textContent = '';
  checkoutButton.disabled = !cartIsValid;
}

function renderCart() {
  invalidateCheckout();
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
      details.append(title, option, controls);
      row.append(thumbnail, details);
      itemsContainer.append(row);
    });
    if (!valid && items.length) cartMessage.textContent = 'Remove unavailable items before checkout.';
    subtotal.textContent = money.format(total);
    cartIsValid = valid;
    checkoutButton.disabled = !cartIsValid;
  } catch (error) {
    cartMessage.textContent = `Unable to read cart: ${error.message} Use Clear test cart to start again.`;
    cartIsValid = false;
    checkoutButton.disabled = true;
  }
}

document.querySelector('#clear-cart').addEventListener('click', () => {
  try { saveCart([]); renderCart(); }
  catch (error) { cartMessage.textContent = `Unable to clear cart: ${error.message}`; }
});
window.addEventListener('storage', renderCart);
checkoutForm.addEventListener('input', invalidateCheckout);
checkoutForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  invalidateCheckout();
  const attempt = checkoutAttempt;
  checkoutButton.disabled = true;
  checkoutMessage.textContent = 'Requesting a test shipping quote…';
  try {
    if (typeof Stripe !== 'function') throw new Error('Stripe could not load. Check your connection and try again.');
    const address = Object.fromEntries(new FormData(checkoutForm));
    const response = await fetch('/api/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: readCart(), address })
    });
    const result = await response.json();
    if (attempt !== checkoutAttempt) return;
    if (!response.ok) throw new Error(result.error || 'Unable to start checkout.');
    if (typeof result.client_secret !== 'string' || typeof result.publishable_key !== 'string' ||
        !/^pk_test_[a-zA-Z0-9]+$/.test(result.publishable_key)) throw new Error('Invalid test checkout configuration.');
    const stripe = Stripe(result.publishable_key);
    const checkout = stripe.initCheckoutFormSdk({
      clientSecret: result.client_secret,
      appearance: {
        theme: 'stripe', labels: 'auto', inputs: 'spaced',
        variables: {
          borderRadius: '4px', colorBackground: '#ffffff', colorDanger: '#df1b41',
          colorPrimary: '#0570de', colorSuccess: '#00c853', colorText: '#30313d',
          fontFamily: 'default', fontSizeBase: '16px', spacingUnit: '4px'
        }
      }
    });
    stripeForm = checkout.createForm({ layout: 'expanded' });
    stripeForm.on('loaderror', () => {
      if (attempt !== checkoutAttempt) return;
      invalidateCheckout();
      checkoutMessage.textContent = 'Stripe could not load the checkout form. Please try again.';
    });
    stripeForm.mount(stripeContainer);
    const loadActionsResult = await checkout.loadActions();
    if (attempt !== checkoutAttempt) return;
    if (loadActionsResult.type !== 'success') throw new Error(loadActionsResult.error?.message || 'Stripe could not load the checkout form.');
    stripeForm.on('confirm', async (confirmEvent) => {
      try {
        await loadActionsResult.actions.confirm({ formConfirmEvent: confirmEvent });
      } catch {
        checkoutMessage.textContent = 'Unable to confirm the test payment. Please try again.';
      }
    });
    checkoutMessage.textContent = 'Complete your test payment below. Use the same shipping address as the quote.';
  } catch (error) {
    if (attempt !== checkoutAttempt) return;
    if (stripeForm) {
      stripeForm.destroy();
      stripeForm = undefined;
    }
    checkoutMessage.textContent = `Test checkout could not start: ${error.message}`;
    checkoutButton.disabled = false;
  }
});
renderCart();
