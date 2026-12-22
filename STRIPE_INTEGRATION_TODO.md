# Stripe checkout integration

## Values to Replace

No sample product prices or return URLs were inserted. Checkout uses the existing catalog prices and local success page.

## Configured Parameters

Session parameters are in [checkout.js](checkout.js).

| Parameter | Value |
| --- | --- |
| `ui_mode` | `form` |
| `mode` | `payment` |
| `billing_address_collection` | `auto` |
| `phone_number_collection` | `{"enabled":false}` |
| `automatic_tax` | `{"enabled":true}` |
| `submit_type` | `auto` |
| `integration_identifier` | `custom_embedded_web_0001` |
| `shipping_address_collection` | US only, as requested |

`payment_method_collection` is omitted because Stripe accepts it only in subscription mode; its default is `always`. The requested Canada and Mexico destinations were not added because the quote form supports US addresses only.

## Setup and next steps

- Install dependencies with `npm install`. Configure `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY` with matching Stripe **test** keys, plus `SHIPPO_API_KEY` and `SHIP_FROM`, in your terminal or private `.env` file as described in the [README](README.md). Existing terminal environment variables override `.env`. Restart the server after changes. Live keys are rejected.
- Configure Stripe Tax in the sandbox and add at least one test tax registration. Use a customer address in that jurisdiction; see [testing Stripe Tax](https://docs.stripe.com/tax/testing). Test registrations do not affect live mode.
- [cart.html](cart.html) loads Stripe.js; [cart.js](cart.js) requests a Shippo quote and a Checkout Session, then mounts the embedded form. [server.js](server.js) and [checkout.js](checkout.js) create the session; [success.js](success.js) verifies the payment status after redirect.
- Run `npm test`. For an end-to-end test, use Stripe test card `4242 4242 4242 4242`, a future expiry, and any three-digit CVC. Check the Stripe test dashboard; no real order is created.
- The form collects a shipping address separately from the Shippo quote. Enter the same address both times; changing it in Stripe does not update the quote. Stripe calculates test tax based on its sandbox settings.
- Before going live, implement and verify reliable address matching and international shipping if needed, accurate taxes, product and package data, persistent orders, fulfillment, inventory, order tracking, authenticated administration, and secure webhook handling. This local prototype is not production-ready.
- Resources: [Stripe support](https://support.stripe.com), [Stripe documentation](https://docs.stripe.com/mcp), and [testing](https://docs.stripe.com/testing).
