# Pressure Drop Filtration storefront concept

This is a **local prototype**, not a replacement for the existing store. Live Stripe and Shippo credentials are rejected. There are no real orders, inventory reservations, fulfillment, persistent customer-message threads, or admin portal. The contact form can send real email when configured. Do not deploy this as a commerce site.

## Privacy and local preview

`square-messages.txt` contains private customer conversations. The included server serves an explicit allowlist of public files and does not serve this file, configuration files, or backend code. **Do not use a generic static server or deploy this directory:** either could expose the private conversations. Keep customer exports out of any deployment.

With Node.js 20 or later, install dependencies with `npm install`, start with `npm start`, and open <http://127.0.0.1:4242/>. The server loads an optional `.env` file from the directory where it starts; environment variables already set in the terminal take precedence. Restart after changes. Keep `.env` private and never commit or share it. The server binds to loopback only. Product pages, the cart, the FAQ, and the manuals page work without payment credentials; checkout requires the test configuration below. The manuals embed published Google Docs and require an internet connection. The home page automatically loads the King Tubby video from YouTube; playback starts when selected.

## Contact form email

The internal contact page sends form submissions to `kevin@pressuredropfiltration.com` through Resend; replies go to the visitor's email address. Messages are not stored by this prototype. Submitting the form sends its contents to Resend and can send a **real email**, even while checkout remains in test mode.

1. Create a Resend account, verify a sending domain, and create an API key. Choose an email address on the verified domain as the sender.
2. Before starting the server, set `CONTACT_FROM_EMAIL` to that verified sender address and `RESEND_API_KEY` to the key in your local terminal. For example, in Bash:

   ```sh
   export CONTACT_FROM_EMAIL='noreply@your-verified-domain.com'
   read -r -s -p 'Resend API key: ' RESEND_API_KEY; printf '\n'; export RESEND_API_KEY
   ```

   Replace the example sender with your verified address. Do not commit credentials or share them in chat.
3. Run `npm start`, open <http://127.0.0.1:4242/contact.html>, and submit a test inquiry. Check the recipient inbox and Resend dashboard; acceptance by Resend does not guarantee delivery. Without configuration, the form reports an error and does not claim the message was sent. Opening the page directly as a file cannot send the form.

If Resend rejects a submission, the server terminal logs its HTTP status without logging the key or inquiry. A 401 indicates an authentication problem; for a 403, check that the sender domain is verified, the key is active, and Resend permits sending to the recipient. A 400 indicates a request or key validation problem, and 429 indicates a quota or rate limit. See [Resend's error guide](https://resend.com/docs/api-reference/errors) for details. Restart the server after changing environment variables.

The prototype includes basic request validation and a local rate limit. Before public deployment, add production-grade spam prevention, monitoring, privacy policies, and hosting safeguards.

## Stripe and Shippo test checkout

1. Create a Stripe **test** secret key and publishable key, and obtain a Shippo **test** API token. Configure carrier accounts for test rates as required by Shippo. Configure Stripe Tax in the sandbox, including business origin, product tax settings, and at least one test tax registration. Stripe calculates tax only for registered jurisdictions; see [Stripe's test guide](https://docs.stripe.com/tax/testing).
2. In a private local terminal, set `STRIPE_SECRET_KEY` to the Stripe `sk_test_...` or `rk_test_...` key, `STRIPE_PUBLISHABLE_KEY` to the matching `pk_test_...` key, `SHIPPO_API_KEY` to the `shippo_test_...` token, and `SHIP_FROM` to a JSON object with `name`, `street1`, `city`, two-letter `state`, and `zip`; `street2` is optional. For example, the address format is:

   ```sh
   export SHIP_FROM='{"name":"Test Winery","street1":"123 Main St","city":"Napa","state":"CA","zip":"94559"}'
   ```

   Use your actual ship-from information for testing. Set keys privately in the terminal environment or the local `.env` file; do not commit them or share them in chat. For example, in a Bash terminal:

   ```sh
   read -r -s -p 'Stripe test key: ' STRIPE_SECRET_KEY; printf '\n'; export STRIPE_SECRET_KEY
   read -r -p 'Stripe test publishable key: ' STRIPE_PUBLISHABLE_KEY; printf '\n'; export STRIPE_PUBLISHABLE_KEY
   read -r -s -p 'Shippo test token: ' SHIPPO_API_KEY; printf '\n'; export SHIPPO_API_KEY
   ```
3. Run `npm start`, visit the local address above, add a product with configured packaging to the test cart, and enter a US destination. The server requests Shippo test rates and uses the least expensive USD rate for each package. Enter the **same address** in Stripe: changes there do not update the earlier Shippo quote.
4. On Stripe Checkout use a [Stripe test card](https://docs.stripe.com/testing#cards), never a real card. The return page checks the session's payment status with Stripe. The cart remains unchanged after a test payment. Check Stripe's test dashboard for the payment; no fulfillment or order record is created here.

The server validates cart items, variants, quantities, and prices against `catalog.js`; client-supplied prices are ignored. It limits checkout to 10 packages and returns errors for unavailable items or missing parcel data. A test account, a valid origin/destination, and suitable test carrier configuration are required; neither an actual Shippo quote nor a Stripe test payment can be verified without those credentials. See [Stripe integration setup](STRIPE_INTEGRATION_TODO.md) for remaining steps.

### Shipping limitations

Sandbox package dimensions and weights come from Square's item-level assignments. They are **unverified**, including the box used for the 1.0-cu.-ft. VA kit and whether two-packs and kits fit their assigned boxes. The prototype quotes each quantity as a separate identical package; it does not optimize packing or buy labels. NF membranes have no assigned box and cannot be checked out. Verify every item's packed weight, dimensions, and packaging before using real shipping rates.

## Catalog and launch considerations

The catalog contains selected, non-archived products and options from the December 18, 2026 Square export, plus the proposed NF membrane ($400 each, $650 for two) and an MF membrane listing with pricing by inquiry. Prices and descriptions are snapshots, and blank stock quantities mean unknown—not zero. Confirm product specifications, image matches, availability, pricing, technical guidance, and policies before publication.

The owner-supplied 4040 membrane photo is used as a reference for the BW, XLP, and NF listings; individual products may differ.

Before any live launch, implement and audit authenticated administration, inventory and order workflows, fulfillment, customer messaging, persistent orders, secure payment webhook handling, verified tax and shipping, and production hosting. Review the customer FAQ and manuals and migrate any remaining pages. Keep live payments disabled until these steps are complete.

Run the focused automated tests with `npm test`.
