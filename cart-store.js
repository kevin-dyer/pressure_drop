const CART_KEY = 'pressure-drop-test-cart-v1';

function readCart() {
  const saved = localStorage.getItem(CART_KEY);
  if (!saved) return [];
  const items = JSON.parse(saved);
  if (!Array.isArray(items) || items.some((item) =>
    !item || typeof item.name !== 'string' || typeof item.variant !== 'string' ||
    !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10)) {
    throw new Error('Your saved cart is invalid. Clear it to start again.');
  }
  return items;
}

function updateCartCount() {
  try {
    const count = readCart().reduce((total, item) => total + item.quantity, 0);
    document.querySelectorAll('[data-cart-count]').forEach((element) => { element.textContent = count; });
  } catch (error) {
    console.error('Unable to read cart:', error);
    document.querySelectorAll('[data-cart-count]').forEach((element) => { element.textContent = '!'; });
  }
}

function saveCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  updateCartCount();
}

updateCartCount();
window.addEventListener('storage', updateCartCount);
