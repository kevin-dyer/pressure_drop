const statusMessage = document.querySelector('#payment-status');
const sessionId = new URLSearchParams(location.search).get('session_id');

async function checkPayment() {
  if (!sessionId) throw new Error('No test checkout session was provided.');
  const response = await fetch(`/api/checkout-status?session_id=${encodeURIComponent(sessionId)}`);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Unable to verify the payment.');
  statusMessage.textContent = result.paid
    ? 'Stripe confirms your test payment. No real order was placed, and your test cart has not been cleared.'
    : 'Stripe has not confirmed a completed test payment. No real order was placed.';
}
checkPayment().catch((error) => { statusMessage.textContent = `Unable to verify the test payment: ${error.message}`; });
