# Pigeon

[![Test](https://github.com/jakalijey/pigeon/actions/workflows/test.yml/badge.svg)](https://github.com/jakalijey/pigeon/actions/workflows/test.yml)

Pay anyone on Nimiq by name. A Nimiq Pay mini app with `.nim` names, payment requests and bill splitting.

Live: <https://pigeon.heylogram.com> (open it in Nimiq Pay). Hosted on the Heylogram site platform; the server runs at `api.heylogram.com/pigeon`.

Nimiq has no names of its own: an address is 36 characters. Pigeon adds the missing name layer on top of Nimiq (a registry read from chain notes, no smart contract) and an [SDK](sdk/README.md) so any Mini App can resolve names and pay by name.

**Update, October 2026: Hive.** Pigeon's biggest update so far gives every name a home: a site, a database, a shop and a QR till, and a hive where every Nimiq project is on show with its users. Hive's code is in [`hive/`](hive/README.md).

![One name. One home. Hive gives every .nim name a site, a database, a shop and a QR till.](docs/hive-one-name-one-home.png)

![Every home. One window. Hive's honeycomb shows every Nimiq project with its live site and its users.](docs/hive-every-home-one-window.png)

Live numbers: <https://api.heylogram.com/pigeon/api/stats> (names, requests, paid requests, distinct payers, and the same per week).

Videos: [first release](https://youtu.be/gAgeB7Ck_w8) · [every name gets a home](https://youtu.be/vo6qgR4q9zA) · [one name, many doors: full walkthrough](https://youtu.be/8kqYokFOsWs). What changed and when: [CHANGELOG.md](CHANGELOG.md). Why it exists, as a short story: [The pigeon and the tea stall](docs/STORY.md).

Money is a letter. You write `mert.nim`, seal it, and the pigeon flies to the right address. Every person shows up with their Nimiq Identicon, so you can see that the pigeon really belongs to them.

## What it does

- **Send by name.** Type `mert.nim` or an `NQ…` address. The app shows the address and its Identicon and says whether the name matches.
- **Request.** Tie a note to the pigeon's leg (amount and reason) and share the link. When the other person pays, the request turns into "paid" by itself.
- **Split.** Tear a bill into stamps, one per person. Each stamp gets a postmark when that person pays.
- **Get a ring.** Register your own `.nim` name, on chain, with one payment.
- **Sub-rings.** The owner of `pigeon.nim` can give `cafe.pigeon.nim` to any address, or open sub-names so that players claim their own.
- **SDK for other apps.** Any website, game or Nimiq Pay mini app can resolve names, show them, log users in and pay by name. Install with `npm install pigeon-nim` (TypeScript types included) or see [`sdk/`](sdk/README.md).
- **A home for every name.** Every `.nim` name gets a cell in [Hive](https://hive.heylogram.com): a site with its own domain, a database, a shop and a QR till for the counter. Pigeon's home screen opens your cell. See [Hive](#hive-a-home-for-every-name).
- **Fake link warning.** If a request claims to come from `mert.nim` but the money would go to another address, the app blocks the payment and shows both pigeons side by side.

Everything happens with real NIM on Nimiq mainnet, through the Nimiq Pay wallet. The app never holds keys or funds.

**Cost.** Using Pigeon is free and takes no fee on payments. Registering a name is a one-time payment of about 1 USD in NIM for 5 or more letters (4 letters: 3 USD, 3: 5, 2: 8, 1: 10), with no yearly rent. The exact NIM prices are announced on chain by the registry and shown in the app; a name registered earlier keeps the price it was registered under. The rest of this line is history: the gift code `HIVE80` (a free name for the first 80 builders) ended on 11 November 2026 (UTC).

**Tokens.** Pigeon pays in NIM, which meets the Cycle III rule ("USDT, NIM, or both"). USDT by name is planned: today a Mini App needs POL for gas to send USDT on Polygon, and USDT payments in Nimiq Pay were under maintenance on 25 October 2026.

## How `.nim` names work

Nimiq has no smart contracts, so the name registry is a set of public rules applied to ordinary transactions. Anyone can rebuild the exact same table from the chain.

A registration is a transaction that:

1. goes to the registry address,
2. carries the note `nim:<name>` (lowercase letters, digits and single dashes, up to 32 characters),
3. pays at least the price of that name,
4. is included in a block and executed successfully.

If the payment comes from a wallet vault (an HTLC contract, which is how Nimiq Pay holds spendable funds), the name goes to the wallet that made that vault, which is the wallet's own top-up address. The vault names that wallet as its refund address, and Pigeon accepts it only when that wallet really created the vault, itself or by extending one of its own vaults; a vault that names someone else counts for nobody. A vault cannot receive later payments, so this keeps every name payable. Anyone can check it: the vault's creation transaction is public.

Receiving in Nimiq Pay: money sent to a name lands on that top-up address, and Nimiq Pay shows it at once. Pay spends only from its vault, though, and moves top-up money into the vault once it reaches the wallet's Auto-deposit threshold (5 NIM by default). So a small payment is visible right away but becomes spendable a little later. Nothing is lost while it waits. To make every payment spendable immediately: Nimiq Pay → Settings → Auto-deposit threshold → 0 → Save.

The earliest valid registration of a name wins: lower block height first, and inside the same block the lower transaction hash. Later payments for a name that is already taken do not change its owner. The first name an address registers is its primary name, used to show who you are. An owner of several names can choose another one at any time: a transaction to the registry with the note `ana:<name>`. The latest valid choice wins; a choice for a name the sender does not own is ignored.

Prices depend on length: shorter names cost more. A few names such as `nim`, `nimiq`, `admin` and `wallet` are reserved. The reserved list is in `server/rules.mjs`.

Prices are on chain too: the registry announces a price table with the note `fiyat:<1>,<2>,<3>,<4>,<5+>` (whole NIM by name length). Only the registry's own account can announce one, and a table applies from the next block on, so a name registered earlier keeps the price it was registered under. Before the first announcement the prices in `server/config.example.json` applied. The first table was announced on 1 December 2026: `fiyat:60208,48167,30104,18062,6021` (transaction `a4f0c9113661b68248c2227e644664831602e4268b22f5efedbf0207a7bdef11`).

### Sub-names

A sub-name has one level, like `cafe.pigeon.nim`. It is a 1 luna transaction to the registry:

- `alt:cafe.pigeon:<address>`: the owner of `pigeon.nim` gives `cafe.pigeon.nim` to an address (or to themselves without an address).
- `altac:pigeon` / `altkapa:pigeon`: the owner opens or closes sub-names. While they are open, anyone can send `alt:<sub>.pigeon` and take that sub-name for their own wallet.

Only transactions from the parent's current owner count for giving, opening and closing. A sub-name given by someone else never becomes the recipient's primary name by itself; the recipient can still choose it with `ana:`.

### Names for sale

An owner can put a price tag on a name they hold. It is a 1 luna transaction to the registry:

- `sat:pigeon:500`: `pigeon.nim` is for sale at 500 NIM (whole NIM). A newer tag replaces the older one.
- `satma:pigeon`: the tag comes down.

A tag by itself moves nothing: no name and no money. It comes down by itself after 30 days. Pigeon lists the names for sale (with a site in Hive, or the name alone), and Hive paints their cells red. In Hive the owner also says, in signed settings, whether an uploaded site is sold together with the name and adds a short sales text; both count only while they name the same price as the tag on chain.

### Buying a listed name

A listed name is bought in two payments, both sent by the buyer straight to the seller's wallet. The registry only reads them; nobody holds the money in between.

- `ayir:pigeon:500` with the deposit (2% of the price, 1 NIM at least): reserves `pigeon.nim` for 30 minutes. The note names the price the buyer saw; if the tag shows any other price, nothing is reserved. The deposit is part of the price and is not returned, so holding a name without buying it is never free.
- `bedel:pigeon` with the rest: when deposit and payments reach the price, the name moves to the buyer.

While a reservation runs, nobody else can reserve the name, and the seller cannot change the price, take the tag down or offer the name to someone else. After the 30 minutes a late payment still counts as long as nobody reserved after it and the same owner still shows the same price; otherwise it is a plain payment to the seller. A name with an open transfer offer cannot be reserved. The whole price may also be sent with the `ayir` note in one payment; the name then moves at once. That is what Pigeon and Hive do today: one payment, after a last look that the name is still listed at that price and nobody holds it. Two payments that land in the same moment are settled by chain order; the later one stays a plain payment to the seller.

To read these payments, the registry also follows the incoming transactions of every wallet that has put a name of its own up for sale, from the block of its first listing on.

### Giving a name to someone

A name moves to another wallet in two steps, both written to the registry:

- `ver:pigeon:<recipient>`: the owner offers `pigeon.nim`. `<recipient>` is the recipient's address as 27 base64url characters (its 20 bytes), so that a 32-letter name still fits the 64-byte note. A newer offer replaces the older one; `vazgec:pigeon` takes it back.
- `al:pigeon`: the recipient accepts, from the wallet the offer names, no sooner than 12 hours after the offer and within 7 days.

Only the acceptance moves the name. So a name can never land on a mistyped or unwilling address, and an owner who was tricked into signing an offer has 12 hours to take it back. When a name moves, its price tag, its open sub-names and the old owner's `ana:` choice for it end; sub-names already given stay with their owners. The name becomes the new owner's primary name only if they have no other; otherwise they choose it with `ana:`. For 14 days Pigeon tells anyone paying that name that it changed hands.

In Hive the old owner's session, signed settings, own-server link and custom domains end the moment the name moves. An uploaded site, its data, pictures and bee list stay with the name only if it was on sale together with its site; otherwise they are archived out of the new owner's reach, and the new owner starts with an empty cell.

### Whose word counts

Notes that speak for a wallet (`ana`, `alt`, `altac`, `altkapa`, `sat`, `satma`, `ver`, `vazgec`, `al`, and a buyer's `ayir` and `bedel`) count only when the transaction carries that wallet's own signature. From a plain wallet that is every transaction. From a vault (an HTLC, which is what Nimiq Pay pays from) it is a spend the vault's owner signed: `early-resolve`, which is how Nimiq Pay spends, or `timeout-resolve`. A vault's recipient redeeming alone (`regular-transfer`, for example a swap partner) can still pay for a name, which then goes to the vault's owner without becoming their primary name unasked, but it never speaks for the owner.

### Gifts

The registry itself can hand out names. It can send `nim:<name>` to an address to gift one name, or announce a campaign with `hediye:<fingerprint>:<count>:<YYYYMMDD>`, where the fingerprint is the first 16 hex digits of SHA-256 of a code. During a campaign anyone can send any amount with `nim:<name>:<code>`. If the code matches, slots are left and the name has at least 5 letters, the name is free. The first N people win, and each address gets at most one gift per campaign.

## How payments are matched

A request has a short id. The payer's wallet sends the payment with the note `ode:<id> <reason>`. The server reads the recipient's transactions on chain and counts every included payment whose note starts with that tag. Nobody has to report a payment, and the server cannot invent one.

## Security

- **No custody.** The app only asks Nimiq Pay to send a transaction. The user confirms every payment in the wallet.
- **Chain is the source of truth.** Names and paid requests are read from the Nimiq chain with the official `@nimiq/core` light client. The server is only an index; anyone can verify it.
- **Identicons.** Each address has a unique picture. The app shows it everywhere, so a lookalike name or a swapped address is easy to notice.
- **Fake request check.** A request can say which name it comes from. If that name belongs to a different address, the app refuses to pay.
- **Notes are public.** Notes are written on chain, and the app says so before you send.
- **Server limits.** The server validates every input (addresses with their Nimiq checksum), caps body size and rate limits requests.

Found a problem? Please report it privately: [SECURITY.md](SECURITY.md). It also lists the known limits.

## Run it

You need Node.js 20 or newer. Install the server first: the web build takes the Identicons from `server/node_modules`.

```bash
cd server
npm install
cp config.example.json config.json
npm test
```

The web app is plain HTML, CSS and JavaScript in `web/`. `web/build.mjs` bundles everything (including the Identicons and the QR code library) into one `web/dist/index.html` next to the icons and the manifest. The server serves `web/dist`, so build it before you start the server:

```bash
cd ../web
npm install
npm run build
```

Start the server:

```bash
cd ../server
npm start
```

Set `registry` in `config.json` to the address that receives name registrations. Without it, the app still sends, requests and splits, and the ring screen says the registry opens soon. The server connects to Nimiq mainnet as a light client. The first sync takes a few seconds, and the API answers `503 syncing` until then.

Then open `http://127.0.0.1:5290` in a browser to look around. Sending needs Nimiq Pay.

## API

| Method | Path | Returns |
|---|---|---|
| GET | `/api/registry` | registry address, prices, number of names, chain head, `saleDays`, `holdMinutes`, `transferWaitHours`, `transferOpenDays` |
| GET | `/api/stats` | public usage: names, owners, requests, paid requests, splits, distinct payers, NIM paid; `weeks`: new names (gift names apart), payments, distinct payers and NIM per week (weeks start on Monday 00:00 UTC, the last 12) |
| GET | `/api/names` | all registered names, with their sub-name owners, `gift: true` for a name registered free (a gift code or a gift from the registry), `sale` (price in luna, `until`) for a name on sale and `moved` (time) for one that changed hands |
| GET | `/api/sales` | names for sale right now: name, owner address, price and `deposit` in luna, `since`, `until`, the listing transaction, and `reserved` (by whom, until when, paid so far) while a buyer holds it |
| GET | `/api/transfers/:address` | open transfer offers of a wallet: `incoming` (names offered to it, with `acceptFrom` and `until`) and `outgoing` |
| GET | `/api/name/:name` | owner address (plus `sale`, an open `transfer` offer and `moved` when they apply), or `free` with price, `reserved`, `invalid` |
| GET | `/api/address/:address` | the name an address shows (`name`) and every name it owns (`names`) |
| GET | `/api/balance/:address` | balance in luna |
| GET | `/api/vaults/:address` | balance plus the Nimiq Pay vaults this address created (computed in the background; `pending` until ready) |
| GET | `/api/subs/:name` | sub-names under a name (whether they are open: `subsOpen` in `/api/name/:name`) |
| GET | `/api/gift` | whether a gift campaign is open |
| GET | `/api/gift/:code` | slots left and last day for a code (the code itself is never stored) |
| GET | `/api/incoming/:address?since=<height>` | incoming payments with notes and sender names |
| POST | `/api/request` | create a request `{ to, value, note, as }` |
| GET | `/api/request/:id` | request with on-chain payments and status |
| POST | `/api/split` | create a split `{ to, value, people, includeMe, note }` |
| GET | `/api/split/:id` | split with every part's status |

Amounts are in luna (1 NIM = 100,000 luna).

The note words come from Turkish: `alt` = sub-name, `altac` / `altkapa` = open / close sub-names, `hediye` = gift, `ode` = pay, `ana` = the main name an address shows, `fiyat` = price, `sat` / `satma` = sell / do not sell, `ver` = give, `vazgec` = give up, `al` = take, `ayir` = set aside, `bedel` = the price paid. They stay as they are because names already registered on chain use them.

## Hive: a home for every name

A name is more useful when something lives at it. [Hive](https://hive.heylogram.com) shows every name from this registry as a cell in a hive, and the owner signs in with the same wallet:

- **Site and domain.** Upload a built site as a `.zip` (a one-time 10 USD in NIM per name since 1 December 2026; names that had a site before then never pay), or link a site on your own server for free. Connect a domain you bought; the certificate comes by itself.
- **Database with server-side rules.** Every name has its own document database. Players sign in by signature and write only their own document; field rules (type, min, max, length, "only goes up", "locked", time limits) are checked on the server.
- **Sell, tip and get paid at the counter.** Products are listed in signed settings and paid wallet to wallet; Hive marks an order paid when it sees the payment on chain. The QR till makes a one-time `nimiq:` code for a sale. Nimiq Pay drops the note of a scanned code, so each open sale gets a unique amount (12 NIM becomes 12.00387) and is matched by that exact amount on chain. Money never passes through Hive.
- **Sub-names live in the cell.** `lale.garura.nim` shows inside garura's cell, and a player who has both an own name and a sub-name picks which one an app shows.
- **Your own numbers, every week.** The Bees tab of your cell shows, for every week: visits to your site, active bees (everyone who used your cell that week) and new bees, paid sales split into shop orders and QR till sales, your earnings in NIM, the tips you received, and your best-selling products. So you can see how your site, shop or app is doing. Only you see them. Screenshots with sample numbers: [computer](docs/hive-owner-numbers.png), [night](docs/hive-owner-numbers-night.png), [phone](docs/hive-owner-numbers-phone.png).

- **On a computer too.** Mini Apps are made for Nimiq Pay on a phone, but they also run in a desktop browser:
  - **Heylogram Wallet** ([Chrome extension](https://chromewebstore.google.com/detail/heylogram-wallet/khfghhlakeijakdnjkdicmfplhmgoedj)). When there is no Nimiq Pay, it provides the same wallet interface Mini Apps use (`window.nimiq`: accounts, sign, send), so a Mini App or a site using the SDK can sign in, sign and pay from a computer. Every signature and payment is confirmed in the extension.
  - **Webboos** ([desktop browser](https://webboos.heylogram.com)). Once a name has a site in Hive (uploaded or linked), type the name in the address bar, for example `garura.nim`, and the site opens under that name, with no domain to buy. The download from webboos.heylogram.com has the Heylogram Wallet built in; the Microsoft Store version adds it from the Chrome Web Store.

The same [SDK](sdk/README.md) drives it (`hive-db.js`, `nim.js`). Coding agents can read the full API in [AGENTS.md](AGENTS.md). A test game that uses every feature runs at <https://api.heylogram.com/hive/s/garura/>.

## Roadmap

Pigeon keeps growing after the competition. Shipped items are struck through with the version they came in ([CHANGELOG](CHANGELOG.md)); the rest have a target date. Dates are targets, not promises: if one slips, it moves here in the open.

**November 2026: Faces, languages and receipts**
- ~~Spanish, next to English and Turkish.~~ Done in 0.10.0 (19 November 2026): the EN · ES · TR button, or the language of Nimiq Pay.
- ~~Profiles: a display name and a short line on every name.~~ Done in 0.11.0 (19 November 2026): signed by the owner in Hive (My page); Pigeon shows them under the name, never instead of it.
- ~~A menu template for cafes and stalls in Hive.~~ Done in 0.11.0 (19 November 2026): products with prices in NIM, a café / stall template, and a menu board for visitors.
- ~~Receipts: a page for every paid request, order or till sale, linked to its transaction on chain.~~ Done in 0.10.0 and 0.11.0 (19 November 2026): paid requests in Pigeon, shop orders and QR till sales in Hive.
- ~~A usage chart in the hive window: names per week.~~ Done in 0.11.0 (19 November 2026): tap the counters.
- ~~Payments and distinct payers per week in the same chart, gift names shown apart.~~ Done in 0.12.0 (30 November 2026), two days after its target: tap the counters in the hive window. Screenshots: [day](docs/usage-chart-day.png), [night](docs/usage-chart-night.png), [phone](docs/usage-chart-phone.png).
- ~~Every name owner sees their own numbers per week: visits, active and new bees, sales by channel, earnings, tips and best-selling products.~~ Not in the plan, added on 30 November 2026 in 0.12.1 and 0.12.2: the chart above shows the whole registry, this one is for each owner. In the Bees tab of your cell. Screenshot: [computer](docs/hive-owner-numbers.png).

**December 2026: Names that move**
- ~~Transfer a name to another address.~~ Done in 0.14.0 (9 December 2026), a day early: the owner offers, the recipient accepts after 12 hours; only the acceptance moves the name.
- ~~List a name for sale at a price.~~ Done in 0.14.0 (9 December 2026): the owner's price tag on chain, a "Names for sale" shelf in Pigeon, red cells and a For sale filter in Hive, with or without the site.
- ~~Buy a listed name inside Pigeon, paid wallet to wallet.~~ Done in 0.15.0 (9 December 2026): the buyer reserves the name with a small deposit, then pays the rest; both go straight to the seller and the last payment moves the name. Pigeon never holds the money.

**January 2027: Money together**
- Community jar: a group collects for a shared goal and everyone sees who paid. Target: 8 January 2027.
- Repeating requests for monthly dues or a shared rent, with a reminder when a part is late. Target: 15 January 2027.
- Shared tab: who owes whom in a flat or on a trip, settled by name. Pigeon only keeps the record; money goes wallet to wallet. Target: 22 January 2027.
- Payment events for developers: get "a payment for this name arrived" without running your own chain watcher. Target: 29 January 2027.
- An open note standard: the `nim:` rules and the lookup API in one document, so any wallet can read the same names. Target: 31 January 2027.
- USDT by name, once USDT payments are back in Nimiq Pay (gas is paid from the user's own wallet). No date: it waits for Nimiq Pay.

**Done early (October 2026)**
- Sub-names such as `cafe.pigeon.nim`, given by the owner of the parent name or claimed by players when the owner opens them.
- The open library: the [SDK](sdk/README.md) lets any Nimiq app turn `mert.nim` into an address with the same rules, log users in and pay by name.
- Pay at the shop: the QR till in Hive (tested with a real payment on mainnet), plus shops, tips and a home for every name.
- Hive's code is open in [`hive/`](hive/README.md), with a hive window that shows every project with its visitors and users.
- A one-line "Pay by name" button for any website (`<nim-pay>` in the SDK).
- Recent people: the names you paid and who paid you, one tap to pay again.
- Look-alike warning: names that look alike (`rnando` and `mando`) show both Identicons before you pay.
- A printable counter card for every name: the name, its Identicon and a QR code of its address.
- Public usage numbers at `/api/stats`.
- On a computer: Mini Apps run in a desktop browser with the Heylogram Wallet extension, and names with a site open in the Webboos browser.

**Long term: the neighbourhood fund**
People who live together pay into one transparent fund for something they need, a repair, a bridge, a playground. Offers are public, the best value wins, and the money is held in a Nimiq contract and released when the work is done. One name, one voice. No debt, no middlemen, everything on chain.

## Built with

[@nimiq/core](https://github.com/nimiq/core-rs-albatross) (Apache-2.0), [@nimiq/identicons](https://github.com/nimiq/identicons) (ISC) and the Nimiq Pay mini app provider. No framework: plain HTML, CSS and JavaScript, bundled with esbuild for hosting. QR codes by [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT).

## Contributing

Issues and pull requests are welcome. How to set up, test and send a change: [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
