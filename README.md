# Pressure Drop Filtration storefront

Checkout uses **Square production** and can create real payment links. No inventory is reserved. Run locally as below, or see Deployment to publish it.

## Privacy and local preview

`square-messages.txt` contains private customer conversations. The included server serves an explicit allowlist of public files. **Do not use a generic static server or remove the `.gcloudignore` allowlist when deploying:** either could expose private conversations. Keep customer exports and credentials out of any deployment.

Use Node.js 20 or newer. Run `npm install`, then `npm start`, and open <http://127.0.0.1:4242/>. The server binds to loopback (all interfaces on Cloud Run) and loads an optional `.env` file from the startup directory; terminal environment variables take precedence. Restart after changing configuration. Keep `.env` private and never share keys in chat.

## Square catalog and contact

In the [Square Developer Dashboard](https://developer.squareup.com/apps), create or select an application and find its **production** access token and your intended production location ID. Privately set `SQUARE_ACCESS_TOKEN` and `SQUARE_LOCATION_ID` in `.env` or the terminal; do not send them in chat. The application needs `ITEMS_READ` and `INVENTORY_READ` permissions. The token stays on the server. Restart the server after configuring it. The catalog reads production Square data; it does not use a sandbox account. Missing configuration or an API error is shown instead of old prices or stock.

Only active, location-available Square items whose names exactly match the curated names in `catalog.js` appear. Renamed or removed items disappear until the curated list is updated. Duplicate matching names cause an error rather than guessing. Descriptions and details come from the curated list; images come from Square. Missing inventory counts are unknown, not zero; untracked stock has no availability label. Inventory is a snapshot and cannot reserve stock.

The contact page opens an email to `kevin@pressuredropfiltration.com`.

## Checkout

Set `SQUARE_ACCESS_TOKEN`, `SQUARE_LOCATION_ID`, `SHIPPO_API_KEY` (a `shippo_live_` key), `APIVERVE_API_KEY`, `GEOAPIFY_API_KEY`, and `SHIP_FROM` (JSON with `name`, `street1`, `city`, `state`, `zip`) in `.env`, then restart. Create a Geoapify key with access to the Address Autocomplete API. The Square token must have the permissions needed for catalog, inventory, orders and checkout. In the cart, search for and select a US shipping address, add any apartment or suite, select **Get shipping and tax**, then **Checkout**. Checkout creates a real Square payment link; do not use test cards.

Address searches are sent to Geoapify. Only complete US address suggestions can be selected; if the address is missing or the service is unavailable, checkout is blocked. Suggestions are not proof of deliverability. Selections are held in server memory for 30 minutes and are invalidated by a restart; reselect the address if it expires. Multiple server instances require shared selection storage or session affinity.

The server re-checks price and stock against the production catalog. Shipping uses the cheapest FedEx rate returned by Shippo per package, or the cheapest rate from another carrier if no FedEx rate is available; each unit is quoted as a separate package using `shipping-packages.js`. Connect FedEx in Shippo for FedEx rates. Tax uses [APIVerve's ZIP-code rate](https://docs.apiverve.com/ref/salestax), an estimate. It is charged only when shipping to the `SHIP_FROM` state, and never on shipping. The store owner has confirmed these tax assumptions; review them as the business and tax rules change.

Square calculates the total, then creates a payment link with ad hoc line items, a shipping charge, tax, and the quoted shipping address. The app does not buy shipping labels. The cart is not cleared after payment, and a return redirect alone would not prove payment. Ad hoc line items are not linked to Square catalog variations; inventory is not automatically adjusted by this integration. Confirm payment and manage inventory and fulfillment in Square.

## Before public launch

Verify production shipping rates, tax, address handling, payment status, and order fulfillment before launch. Confirm product details, catalog scope, images, inventory, privacy, and security. The application does not implement a local admin portal or persistent customer-message threads.

## Deployment (Google Cloud Run and Firebase Hosting)

Cloud Run runs the server and Firebase Hosting forwards every request to it, providing HTTPS and the custom domain. Deploying publishes a **live checkout**.

One-time setup:

1. Install the Google Cloud CLI (`brew install --cask gcloud-cli`), then run `gcloud auth login` and `firebase login`.
2. Create a Google Cloud project, link a billing account, and add Firebase to it on the Blaze plan (`firebase projects:addfirebase PROJECT_ID`).

Deploy, and redeploy after any change, with `./deploy.sh PROJECT_ID`. The script copies the six checkout settings from `.env` into Secret Manager, deploys the `pressure-drop` service in `us-west1` (one instance), and publishes Hosting. `.env` itself is not uploaded; `.gcloudignore` controls what is. Cloud Build builds the image from `Dockerfile`, and `.dockerignore` controls what goes into it, so add any new file types to both.

Test `https://PROJECT_ID.web.app` without completing a payment. Only then move the domain:

1. In Firebase console > Hosting, add `pressuredropfiltration.com`, and add `www.pressuredropfiltration.com` as a redirect to it.
2. At the DNS provider, add the records Firebase shows and remove the old `A`/`CNAME` records for `@` and `www` that point to Square Online (`199.34.228.171`). **Keep the `MX` records**, which deliver email.

The Square Online site stops being served at this domain. The old `/contact-us`, `/s/shop`, and `/product/...` addresses redirect to the new pages.

The server limits each visitor to 60 address searches and 10 checkout requests per minute, with totals of 2,500 and 500 per day. These counts reset when the instance restarts. Also set a budget alert in Google Cloud.

Run automated tests with `npm test`.
