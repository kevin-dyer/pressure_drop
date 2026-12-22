const contactForm = document.querySelector('#contact-form');
const contactSubmit = document.querySelector('#contact-submit');
const contactStatus = document.querySelector('#contact-status');

contactForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  contactSubmit.disabled = true;
  contactStatus.textContent = 'Sending your message…';
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(contactForm)))
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to send your message.');
    contactForm.reset();
    contactStatus.textContent = 'Your message was accepted by our email service. Thank you for getting in touch.';
  } catch (error) {
    contactStatus.textContent = `Unable to send your message: ${error.message}`;
  } finally {
    contactSubmit.disabled = false;
  }
});
