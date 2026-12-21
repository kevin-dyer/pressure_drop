# Pressure Drop Filtration storefront concept

**Privacy warning:** `square-messages.txt` contains private customer conversations and is currently in this directory. A static server serving this directory can expose it, including in a local preview. Move the file outside the served directory before previewing or deploying, and exclude all private exports from the deployment.

Open `index.html` in a browser, or serve this directory with any static web server. Product photos are sourced from the existing Pressure Drop Filtration site and the supplied local media folder. The local VA filter photos are marked for product-match confirmation; other images without a match remain placeholders. The King Tubby video loads from YouTube when the visitor selects play in an HTTP(S) preview. A direct YouTube link is available, including when opening the file directly.

The customer FAQ is at `faq.html`. It summarizes recurring questions from customer conversations without identifying customers. Review the technical guidance and current policies before publishing.

This is a storefront design prototype, not a replacement for the existing store. The catalog preview in `catalog.js` is a static transcription of the visible, non-archived products and options from the December 18, 2026 Square export. Prices are snapshots, not live data; blank quantities are not interpreted as inventory. The archived Tubby system is excluded, and NF/MF prices are not invented. Product, contact, demo, and manual links intentionally lead to the current Square site. Inventory, carts, Stripe payments, customer messaging, and admin functionality are not implemented. Do not deploy it as a complete commerce site.

Before launch, confirm the product catalog, membrane specifications, pricing, policies, and copy; migrate the existing pages and manuals; and implement a secure backend, authenticated admin portal, inventory and order workflows, customer messaging, and Stripe checkout with webhook verification. Configure hosting and test transactions before changing the current site.
