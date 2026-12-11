# Changelog

What changed in Pigeon, newest first. The app at <https://pigeon.heylogram.com> always runs the latest version.

Versions: the app and its server are numbered here (0.x while the name rules can still grow). The SDK has its own number on npm as [`pigeon-nim`](https://www.npmjs.com/package/pigeon-nim); a release that changes it says so.

## 0.15.4 (11 December 2026): Hive on PixiJS 8.23

- **Hive's renderer is updated from PixiJS 8.19 to 8.23.** No visible change: the hive, for-sale caps, labels, branch and night mode render the same, with no console errors and flat memory across redraws.

## 0.15.3 (11 December 2026): Hive no longer piles up memory

- **Hive frees what it redraws.** The page reads the registry every 5 seconds and redraws the hive. Until now the old cells, labels and the wax caps of for-sale cells were taken off the screen but never freed, so a tab left open kept growing: in a 2.5 minute test 260 GPU textures were created and none released. Now the old ones are released on every redraw and the count stays flat (about 38). Nothing looks different.

## 0.15.2 (10 December 2026): A for-sale cell is capped with wax

- **The cell is sealed, like comb honey at the market.** A cell that is for sale now has red walls and its well is capped with a dome of beeswax. "For sale", the price and the name (`name.nim`) are pressed into the wax, so the tag belongs to the cell itself and never reads as the neighbour's. It replaces the band that ran along the wall in 0.15.1.
- **It moves a little.** A soft light passes over the wax, and at night the wax glows from inside. The cell's floating name label is hidden while the cap shows, so the two never overlap.
- Cells that are not for sale look exactly as before.

## 0.15.1 (9 December 2026): One payment, and buy where you are

After the first real sale on mainnet (`lavanta.nim`, with its site and guest book, for 2 NIM):

- **One payment buys the name.** The Buy button now sends the whole price to the seller at once; the reserve step is gone from the screens (the rule still allows it). Right before the wallet opens, the app checks that the name is still listed at that price and that nobody holds it.
- **Buy on the cell's own page.** The red card in Hive has its own Buy button; it no longer sends you to Pigeon.
- **The tag travels round the cell.** "For sale" and the price run as a band along the cell's own wall, so it never reads as the neighbour's. The sale card on a cell's page has a calmer layout: the price large, what goes to the buyer as chips, one wide button.
- **Hive operators** can let chosen names upload without the fee (`SITE_UCRETSIZ=name1,name2`).

## 0.15.0 (9 December 2026): Buy a listed name

- **Buy in two steps, paid straight to the seller.** On "Names for sale" every listed name has a Buy button. First the buyer reserves the name with a deposit (2% of the price, 1 NIM at least): for 30 minutes it is held for them alone and the price cannot change. Then they pay the rest, and the name moves to their wallet by itself. Both payments go from the buyer's wallet to the seller's; Pigeon and the registry never hold money. The deposit is part of the price and is not returned if the buyer does not finish.
- **What the seller sees.** Nothing to do: the payments arrive in the seller's wallet and the name leaves. While a buyer holds a reservation, the seller cannot change the price, take the tag down or offer the name to someone else.
- **Hive.** The red card on a cell that is for sale has a "Buy in Pigeon" button, or shows that the name is reserved and for how long. What happens to the cell is what 0.14.0 set: an uploaded site and its data follow the name only when it was listed together with its site.
- **Rules.** `ayir:<name>:<price>` (to the name's owner, with the deposit) and `bedel:<name>` (the rest). Both need the buyer's own signature, also from a vault. A late payment counts while nobody reserved after it and the same price still shows. A name with an open transfer offer cannot be reserved. See the README, "Buying a listed name".
- **Server.** `parseReserve`, `parsePayment`, `depositOf`, `HOLD_MS` and the purchase branch of `analyze` in `rules.mjs` (17 new tests, 124 in all). The registry now also reads and follows the incoming payments of every wallet that listed a name (`registry.mjs`; new `registry.test.mjs` with a stand-in chain, 5 tests); if such a wallet cannot be read at start, the server does not start with a half-read registry. `/api/sales` and a name's `sale` carry `deposit` and `reserved`; `/api/registry` carries `holdMinutes`; a moved name's `moved.sold` is the price it was sold for.

## 0.14.0 (9 December 2026): Names for sale, names that move

- **Put a name up for sale.** An owner writes a price tag on chain with their own signature: `sat:<name>:<price>` (whole NIM), `satma:<name>` to take it down. The latest tag wins and a tag comes down by itself after 30 days. In Pigeon a name owner gets a sixth stamp, Sell, that turns red while a name is listed; "Names for sale" is open to everyone, with two shelves: names that come with a site, and names alone. A tag moves no name and no money. Buying inside Pigeon comes next (roadmap: 28 December).
- **Hive shows it.** A cell whose name is for sale is red on the map; a For sale button beside the search box fades the rest and lists them (all / with a site / name only); the cell's page carries a red card with the price, the owner's sales text and what goes to the buyer. The owner's new Sell tab asks what fits the cell: an uploaded site ("sell the name together with it?"), a site that keeps its data elsewhere (the data does not move), a site on the owner's own server (only the name is sold), or a name alone (no questions).
- **Give a name to someone.** `ver:<name>:<recipient>` offers it, `vazgec:<name>` takes the offer back, and the recipient's own `al:<name>` accepts, no sooner than 12 hours after the offer and within 7 days. Only the acceptance moves the name, so it cannot land on a mistyped or unwilling address. Pigeon: "Give this name to someone" (from the Sell screen), a card on the home screen when a name is offered to you, and a note for 14 days when you pay a name that changed hands.
- **When a name changes hands, in Hive.** The old owner's session stops opening the panel at once; their signed settings, own-server link and custom domains end. An uploaded site, its data, pictures and bee list stay with the name only if it was on sale together with its site; otherwise they are archived out of the new owner's reach.
- **Whose word counts (security).** Notes that speak for an owner (`ana`, `alt`, `altac`, `altkapa` and the new ones) now count only when the transaction carries that wallet's own signature. From a vault (HTLC) that means a spend its owner signed (`early-resolve`, which is how Nimiq Pay spends, or `timeout-resolve`). Before, a vault's recipient redeeming alone, for example a swap partner, could have chosen a display name or given a sub-name in the vault owner's name. No such transaction exists on chain: all vault payments the registry has seen are `early-resolve`, and the stricter rule changes no existing name, sub-name or display name.
- **Hardening that went live on 4 December 2026.** Hive: the names of `Object.prototype` cannot be collection or document names (a write to `/api/db/<name>/__proto__/...` reached the whole process); zip uploads are measured by the bytes they really produce, and entries may not share data; reads without a session are limited per visitor and name (3,000 in 10 minutes, 80% of the day), so one address cannot use up a name's day; player sign-in is open only on cells that use players. Pigeon: the history cache is keyed by hour and bounded in size (a caller walking `since=1,2,3...` could fill memory).
- **Server.** Pigeon: `parseSale`, `parseUnsale`, `salesFrom`, `parseTransfer`, `parseTransferCancel`, `parseAccept`, `transfersFrom`, `recipientCode`, `addressFromBytes`, `bytesFromAddress` and the owner-signature check in `rules.mjs`; `GET /api/sales`, `GET /api/transfers/:address`; `sale`, `transfer` and `moved` on a name; the registry keeps each transaction's proof type. 107 rule tests (35 new). Hive: `satis` on every cell of `/api/hive`, `defterAdres`; the owner-change handler; a session is bound to the wallet that signed in. New test `hive/test-devir.mjs` (26 checks, runs its own stand-in registry).

## 0.13.0 (1 December 2026): Prices on chain, Hive upload fee, one address

- **Name prices, announced on chain.** The registry announced its first price table on 1 December 2026, set by the NIM price of that day: 5 or more letters 6,021 NIM (about 1 USD), 4 letters 18,062 (3 USD), 3 letters 30,104 (5 USD), 2 letters 48,167 (8 USD), 1 letter 60,208 (10 USD). Transaction `a4f0c9113661b68248c2227e644664831602e4268b22f5efedbf0207a7bdef11`. Only the registry's own account can announce a table (a vault cannot pose as the registry, a note from anyone else is ignored); it applies from the next block on, and a name registered earlier keeps the price it was registered under. When the NIM price moves a lot, a new table is announced the same way.
- **Upload fee in Hive.** Uploading a built site to Hive's server now costs a one-time 10 USD in NIM per name (60,208 NIM at the 1 December rate). The panel shows the amount before you pay; the payment goes wallet to wallet to Hive's vault (the registry address) with a memo that ties it to the name, and the upload goes on once Hive sees it on chain. One payment per name, never again. Linking a site on your own server stays free, and names that had a site before 1 December 2026 never pay. `GET /api/site-ucreti/<name>` (owner's session) tells whether it is due; `PUT /api/yukle/<name>` answers `402 site_ucreti` with what to pay.
- **One address.** Pigeon, Hive and their bee counter now talk to `api.heylogram.com` (`/pigeon`, `/hive`). The old `signal.heylogram.tv/pigeonapi` and `/kovanapi` addresses still answer, so pages with the old counter line keep counting.
- **Server.** Pigeon: `parsePrices` and the price table in `analyze` (`rules.mjs`); `/api/registry` and a free name's price follow the latest table (6 more tests). Hive: the upload fee, set on the server with `SITE_UCRETI_NIM`, `SITE_UCRET_ADRES`, `SITE_UCRETI_USD` and `SITE_UCRET_BASLANGIC`; without them there is no fee. Both servers were redeployed.

## 0.12.2 (30 November 2026): Active bees, earnings, best-selling products and tips for every owner

The Bees tab of your cell now has six parts. What each one counts, one by one:

- **Visits per week.** Visitors of your site, once per person per day, added up for the week. Kept per day since 30 November 2026 (0.12.1); earlier weeks are empty.
- **Bees per week: active and new.** New: everyone who came to your cell for the first time that week (a wallet sign-in, a sub-name or a user on your app's own list); this goes back to your first bee. Active (new in this version): everyone who signed in or used your cell with their player session that week, each person counted once a week. Active bees are kept from 30 November 2026 on, as a short fingerprint per person, not the address.
- **Sales per week: orders and till.** Paid sales, split by where they came from: shop orders (a product from your list, bought on your cell or through the SDK) and QR till sales (a one-time code from Take payment). Only sales whose payment Hive saw on chain count; unpaid and expired ones do not.
- **Earnings per week (NIM).** The NIM of those sales, orders and till apart, back to your first sale. The money always went from the buyer straight to your wallet; Hive only counts it.
- **Tips per week (NIM).** Tips sent with the tip button on your cell (they carry the note `Tip <name>.nim`), read from the chain through Pigeon, so tips from before this version count too. A plain payment to your address without that note is not a tip here.
- **Best-selling products.** Your products in these weeks, by the NIM they earned, with how many were sold. A till sale has no product, so it is not in this list.

Tap a week in any chart and one line shows all its numbers; "Show as a table" lists every week. Only you see these numbers.

- **Server.** `GET /api/haftalik/<name>` (owner's session) now also answers, per week, `aktif`, `siparis`, `kasa`, `nimSiparis`, `nimKasa`, `bahsis` and `bahsisNim`, and next to the weeks `urunler` (best-selling products), `aktifBaslangic` and `bahsisOkundu` (false when the chain could not be read; tips are kept 10 minutes). Earlier fields answer as before. The Hive server was redeployed with only this change.
- **The guide for coding agents** (`hive/llms-full.txt`, `AGENTS.md`) lists what the owner sees per week.

<p><img src="docs/hive-owner-numbers.png" width="560" alt="A cell owner's numbers per week with sample data: visits, active and new bees, sales by orders and till, earnings, tips and best-selling products"> <img src="docs/hive-owner-numbers-phone.png" width="190" alt="The same on a phone"></p>
<p><img src="docs/hive-owner-numbers-night.png" width="560" alt="The same at night"></p>

## 0.12.1 (30 November 2026): Your own numbers, every week

- **For every name owner.** The usage chart of 0.12.0 shows the whole registry. Now every owner also gets their own: the Bees tab of a cell shows visits to the site, new bees and paid sales (shop orders and QR till sales, with their NIM) for every week. Tap a week to read it; "Show as a table" lists them all. Only the owner sees these numbers.
- **Visits per day.** Hive kept only today's and the total visit count; from 30 November 2026 it also keeps visits per day (the last 120 days), so visits per week start from that date. New bees and sales count back from the start, because their times were always kept.
- **Server.** `GET /api/haftalik/<name>` with the owner's session answers `{ ziyaretBaslangic, haftalar: [{ start, ziyaret, ari, satis, nim }] }` (weeks start on Monday 00:00 UTC; `ziyaret` is null before visits were kept per day). The Hive server was redeployed with only this change.

<p><img src="docs/hive-owner-weekly.png" width="520" alt="A cell owner's weekly numbers with sample data: visits, new bees and sales per week"> <img src="docs/hive-owner-weekly-phone.png" width="200" alt="The same on a phone"></p>

## 0.12.0 (30 November 2026): Payments per week

- **Payments per week.** Tapping the counters in the hive window opens two charts on the same weeks: new names, with gift names (a gift code or a gift from the registry) apart from bought ones, and payments, with the distinct wallets that paid. Tap or hover a week to read its numbers; "Show as a table" lists every week. This was the last November item of the roadmap, due on 28 November.
- **Server.** `GET /api/stats` adds `weeks`: new names, gift names, payments, distinct payers and NIM per week (weeks start on Monday 00:00 UTC, the last 12). `GET /api/names` marks a name registered free with `gift: true`. Everything else answers as before; the Pigeon server was redeployed with only this change.
- **Night mode.** The usage card stayed white with light text at night; it now uses the night colours.
- **Linking a site.** Before signing, Hive says when an address can never be linked: it must be a public https address, so a site running on your own computer (localhost) is refused. A cell whose bee counter runs without a linked site says so.

<p><img src="docs/usage-chart-day.png" width="250" alt="Usage chart by day: new names per week with gift names apart, payments per week with distinct payers"> <img src="docs/usage-chart-night.png" width="250" alt="The same chart at night"> <img src="docs/usage-chart-phone.png" width="250" alt="The same chart on a phone"></p>

## 0.11.0 (19 November 2026): Profiles, menus, receipts in Hive, usage chart

- **Profiles.** A name's owner can sign a display name next to the short intro in Hive (My page). Hive shows it above the name; Pigeon shows the display name and the intro under the name of the person you pay or who sent you a letter. It never replaces the `.nim` name: a display name can say anything, the ring cannot.
- **Menus.** My page has a products and menu editor: name, price in NIM and optional stock per item, saved as the signed `urunler` setting that Hive's sales and the SDK already read. A café / stall template fills the usual items without prices; the owner writes them. "Show as a menu" turns the products into a one-line menu board for visitors.
- **Receipts in Hive.** The vault tab lists the cell's shop orders, and paid orders and QR till sales link their transaction on nimiq.watch.
- **Usage chart.** Tapping the counters in the hive window opens new names per week (from registration times on chain) with Pigeon's public totals of paid requests and distinct payers.
- **Server unchanged.** Everything above runs on the existing APIs; the Pigeon and Hive servers were not redeployed.

## 0.10.0 (19 November 2026): Spanish and receipts

- **Spanish.** Pigeon speaks English, Spanish and Turkish. It follows the language of Nimiq Pay or the browser; the EN · ES · TR button switches it, and the choice is kept.
- **Receipts.** The receipt after a payment links the transaction to the nimiq.watch block explorer, and Share sends that link. The link of a paid request now shows a receipt too: who paid, how much, when, and the transaction on chain.
- **Start screen.** A console warning from the opening animation (a radius a hair below zero) is gone.

## 0.9.0 (19 November 2026): Security policy, contributing guide, more tests

- **Security.** [SECURITY.md](SECURITY.md): how to report a problem privately (pigeon@heylogram.com), what is in scope, and the known limits.
- **Contributing.** [CONTRIBUTING.md](CONTRIBUTING.md): set up, tests, and the rules a change must keep.
- **Tests on every push** now cover the SDK too (`sdk/sdk.test.mjs`: names, payments, sub-names, sign-in and the database client, with a fake wallet and a fake server) and check that the web app builds. Hive's database and sign-in tests run against a local Hive in demo mode.
- **README.** "Run it" in the right order: install the server, build the web app, then start the server.
- **HIVE80** is gone from the roadmap list; the code ended on 11 November 2026.

## 0.8.1 (11 November 2026): Limits for heavy reads

- **Pigeon history reads.** Any address the API is asked about is read up to its newest 5,000 transactions, and at most ten vault scans run in the background at once. The name registry itself is still read in full.
- **Hive site checks.** A page fetched to check a site's signature is read up to 3 MB (a proof file up to 64 KB), and at most 20 such checks run a minute.
- **Hive paths.** A site's files are served only from inside its own folder.
- **Hive in this repository** now matches the live server (`api.heylogram.com` addresses in the SDK copies and guides). AGENTS.md lists every file type an upload accepts, and the owner sign-in test uses a sample name.
- **README.** The features that shipped on 25 October moved from the roadmap to "Done early".

## 0.8.0 (11 November 2026): Vault owners checked, tests on every push

- **Vault owner, checked.** A vault's refund address now counts only when that wallet created the vault, itself or by extending one of its own vaults. Every name registered so far keeps its owner.
- **Addresses.** Requests and splits check the full Nimiq address (alphabet and checksum), like the name rules and the SDK.
- **Request ids.** A new request or split never reuses an id that is in use.
- **Tests on GitHub.** Every push runs the server tests (`.github/workflows/test.yml`).
- **README.** `/api/subs`, the `ana:` note and given sub-names are described exactly as the code works.

## 0.7.0 (10 November 2026): Nimiq Pay vaults that were extended, SDK 1.0.0 on npm

- **Vault owner from the vault itself.** Nimiq Pay keeps spendable NIM in an HTLC vault and, before it times out, moves it into a new vault created by the old one. Pigeon now reads the owner from the refund address written in the vault, so a payment from an extended vault is credited to the right wallet, and a name can never be given to a vault address.
- **Balances.** Extended vaults are followed to the live one, so `/api/vaults/:address` and `/api/balance/:address` show the full spendable amount.
- **Tests.** `server/vaults.test.mjs` covers direct, extended, refunded and foreign vaults.
- **SDK on npm.** `npm install pigeon-nim` gives `nim.js` and `hive-db.js` with TypeScript types. The SDK and the docs now use `api.heylogram.com/pigeon` and `api.heylogram.com/hive`; the old `signal.heylogram.tv` addresses keep working.

## 0.6.0 (6 November 2026): Choose the name you show

- **One-letter names.** They now have their own price: 100,000 NIM. Other prices stay the same.
- **One address, many names, your choice.** If you own more than one name, Pigeon's ring screen lets you pick the one that shows for your address in every app. It is a 1 luna transaction with the note `ana:<name>`. Your other names stay yours and keep receiving payments.
- **SDK.** `allNames(address)` and `setMainName(name)`. `/api/address/:address` now also returns `names`.

## 0.5.0 (30 October 2026): Hive one tap away

- **Hive stamp.** A name owner gets a fifth stamp next to Get ring that opens the name's cell in Hive. The five stamps share one row; on a phone set to larger text, a label that doesn't fit shrinks until it does.
- **The live card leads to Hive.** "name.nim is live" now opens the cell in Hive (visits, bees, the till); the site itself is the "Open the site" link under it. For the pigeon name the site was Pigeon itself, so the card seemed to do nothing.
- **Right after the ring.** The welcome card says it plainly: upload your site, or link the one you already have with one line.
- **Desktop scene.** On wide screens a small village sits behind the app; at night the child walks home and the sheep go to the barn.

## 0.4.0 (25 October 2026): Free names for builders

- **Gift code HIVE80.** The first 80 builders get a free `.nim` name with 5 or more letters: type the name in Pigeon, enter `HIVE80`, sign a 1 luna transaction. One per wallet, until 11 November 2026. The campaign is announced on chain by the registry.
- **Hive on phones.** The owner tabs moved from the bottom to the top of the screen. In Nimiq Pay the Mini App window reaches behind Android's navigation bar and reports no bottom inset, so a bottom bar sat under the system buttons. The selected tab stays in view.
- **Hive's code is open.** The Hive server, the owner panel and its tests are now in [`hive/`](hive/README.md) under the same MIT licence.
- **Pay button for any website.** `<nim-pay to="mando" amount="5">` in the SDK shows the name and amount and pays by name on click (see [sdk/README.md](sdk/README.md)).
- **Recent people.** The send screen shows the names you paid and who paid you; tap one to pay again. Kept inside Nimiq Pay too.
- **Look-alike warning.** When a name looks like another registered name (`rnando` and `mando`), both Identicons show side by side before you pay.
- **A site links itself.** After the owner signs once in Hive and the signed line is on the page, the first visit links the cell; no "Link" button needed. The signature is the proof, so nobody else can link a site to your name. A coding agent can do everything after that one signature (see [AGENTS.md](AGENTS.md)).
- **Add your site, right after the ring.** Pigeon shows a card that opens your Hive cell as soon as the name is yours.
- **Counter card in Hive.** Get paid → Print the card: your name, your Identicon and a QR of your address on one sheet.
- **Public usage numbers.** `GET /api/stats` shows names, owners, requests, paid requests, splits and distinct payers.
- **README.** Two pictures at the top: one name, one home; every home, one window. README now opens with what Pigeon adds to Nimiq, what it costs and why it pays in NIM.

## 0.3.0 (24 October 2026): Every name gets a home

Video: <https://youtu.be/vo6qgR4q9zA>

- **Hive.** Every `.nim` name now has a cell in [Hive](https://hive.heylogram.com). Pigeon's home screen shows "yourname.nim has a cell in Hive" and opens it.
- **Site and domain.** Upload a built site as a `.zip` or link your own server, then connect a domain you bought. The certificate comes by itself.
- **QR till for the counter.** Type an amount, show a one-time `nimiq:` QR, and the screen turns green when the payment is seen on chain. Each open sale gets a unique amount (12 NIM becomes 12.00387) because Nimiq Pay drops the note of a scanned code. Tested with a real payment on mainnet.
- **Shop, tips and prizes.** Products in signed settings, paid wallet to wallet. An order is marked paid only when the payment is on chain. Visitors can tip 1, 5 or 10 NIM.
- **Database with server-side rules.** Every name has a document database. Players sign in by signature and write only their own document. Field rules (type, min, max, length, only goes up, locked, time limit) are checked on the server.
- **Pictures on your page.** A cover picture and a products card with photos.
- **On a computer.** Sign in with the Heylogram Wallet extension, or open `garura.nim` in the Webboos browser.
- **SDK and a guide for coding agents.** [`sdk/`](sdk/README.md) (`nim.js`, `hive-db.js`) and [AGENTS.md](AGENTS.md).
- **Sub-names and gifts.** `lale.garura.nim` given by the owner or claimed by players when the owner opens them; gift codes for free names.
- **Roadmap.** The November item "pay at the shop" arrived early.
- **The registry can name itself.** It cannot pay itself, so it sends 1 luna with `nim:<name>` to the burn address, the same way gift campaigns are announced. Only the registry can do this; reserved words stay blocked. The registry is now `heylogram.nim`.

## 0.2.0 (18 October 2026): Rings and accounts

- The leg ring: engraved name, the owner's Identicon seal and registration number. Tap it to replay the engraving.
- Names paid from a Nimiq Pay vault belong to the vault's creator, so every name stays payable.
- The named or funded account shows as the main address.
- The action button stays above the keyboard.
- Roadmap with dated updates.

## 0.1.0 (17 October 2026): First release

Video: <https://youtu.be/gAgeB7Ck_w8>

- Send NIM by name, payment request links, bill splitting with stamps, and getting a `.nim` ring, inside Nimiq Pay.
- Fake link warning: a request that claims a name but pays another address is blocked.
- Follows the Nimiq Pay language; uses every wallet account for balance and incoming letters.
