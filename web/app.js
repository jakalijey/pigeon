import { perched, flying, logo, postmark, isNight } from './pigeon.js?v=2';
import { sahneHTML } from './sahne.js';
import { playSplash } from './splash.js?v=2';
import { playEvent } from './events.js?v=3';
import qrcode from 'qrcode-generator';
import { ring } from './ring.js?v=1';

const host = window.nimiqPay?.language || navigator.language || 'en';
const pickLang = (l) => { const x = String(l || '').toLowerCase(); return x.startsWith('tr') ? 'tr' : x.startsWith('es') ? 'es' : 'en'; };
const LOCALE = { tr: 'tr-TR', en: 'en-US', es: 'es-ES' };
const LANGS = ['en', 'es', 'tr'];
// a language the user picked with the language button wins over the browser and over Nimiq Pay
// (Electron browsers report the Windows language, not the browser setting)
const savedLang = (() => { try { const s = localStorage.getItem('pg_dil'); return LANGS.includes(s) ? s : null; } catch { return null; } })();
let lang = savedLang || pickLang(host);
document.documentElement.lang = lang;

const TEXTS = {
  en: {
    app: 'Pigeon', tagline: 'Nimiq’s new form', send: 'Send', request: 'Request', split: 'Split', ring: 'Get ring',
    noRing: 'No ring yet', letters: 'Letters for you', noLetters: 'No letters this week.',
    openInPay: 'Open this app in Nimiq Pay to send and receive.', retry: 'Try again', flyHome: 'Pigeon flies inside the Nimiq Pay wallet.', scanQr: 'Scan with your phone and Pigeon opens in Nimiq Pay.', openPay: 'Open in Nimiq Pay', noPay: 'No Nimiq Pay yet?', connecting: 'Reaching the Nimiq network…', walletWait: 'Connecting to Nimiq Pay…',
    write: 'Write a letter', to: 'TO', toHint: 'name.nim or NQ address', ringOk: 'Ring matches', plain: 'Plain address, no ring', noName: 'Nobody wears this ring', moved: 'Wallet vault address: sending to its owner’s wallet',
    stampHint: 'The picture on the stamp belongs to this address. Check it matches the one on your friend’s screen.',
    recent: 'Recent', alike: (n) => `Looks like ${n}.nim — check the picture`,
    notePh: 'Add a note', noteHint: 'The note is written on chain. Anyone can read it.', seal: 'Seal and fly', sending: 'Waiting for your wallet…',
    delivered: 'DELIVERED · NIMIQ POST · ', note: 'Note', fee: 'Fee', tx: 'Transaction', share: 'Share', done: 'Done',
    tie: 'Tie a note to its leg', amount: 'AMOUNT', what: 'WHAT FOR', create: 'Tie the note',
    reqHint: 'Whoever gets the link sees your pigeon at their window. When they pay, it flies back to you.',
    copy: 'Copy', copied: 'Copied', waiting: 'Waiting', paid: 'Paid', partial: 'Part paid', atWindow: 'Pigeon at the window', back: 'Back to you',
    splitT: 'Split the letter', people: 'WHO PAYS', addPerson: 'name.nim or a name', add: 'Add', includeMe: 'I pay a share too', splitIt: 'Tear into stamps',
    stampsOf: (n, s, k) => `${n} stamps · ${s} NIM each · ${k}/${n} stamped`, nudge: 'Remind', splitHint: 'Every person who pays gets a postmark on their stamp. When all are stamped, the letter is complete.',
    paidMark: 'PAID · PAID · ', sentYou: 'sent you a letter', ringIs: (n) => `Ring matches ${n}`, noRingWarn: 'No ring. Check the address with them.',
    notNow: 'Not now', pay: 'Pay', alreadyPaid: 'This letter is already paid.',
    fakeT: (n) => `This pigeon is not ${n}.nim`, fakeP: (n) => `The letter claims to come from <b>${n}</b>, but its ring belongs to another address.`,
    should: 'Should be', arrived: 'Arrived', noMatch: 'ring does not match', blocked: 'Payment blocked', fakeHint: 'Ask them another way. The pigeon was sent back.', goBack: 'Go back',
    ringT: 'Get your pigeon a ring', free: 'This ring is free', taken: (a) => `Taken by ${a}`, reserved: 'Reserved', invalid: 'Letters, digits and single dashes only',
    price: 'Engraving', forever: 'Duration', foreverV: 'Forever', how: 'How', howV: 'Note', rule: 'Rule', ruleV: 'First on chain wins',
    ringHint: 'With a ring your friends find you by name, and your pigeon always lands at the right window.',
    hiveT: (n) => `${n}.nim has a cell in Hive`, hiveS: 'Your site, a shop, a QR till, tips.', siteAddT: 'Your cell in Hive is ready: put your site in it', siteAddS: 'Upload your site, or link the one you already have with one line. It opens by your name.', sdkL: 'Building an app? The SDK is on GitHub', freeB: 'Free until Nov 11', upFree: 'Upload your site free until Nov 11.', up: 'Upload your site: it goes in the window and opens by your name.', haveSite: 'Already have a site? Link it with one line', liveT: (n) => `${n}.nim is live`, liveS: (v, b) => `Today ${v} visitors · ${b} bees`, seeHive: 'See it in the hive', openSite: 'Open the site', hiveTile: 'Hive', payL: 'Take NIM payments on your site with one line',
    subOpenOn: 'Players can take their own sub-ring: ON', subOpenOff: 'Players can take their own sub-ring: OFF', subOpenHint: 'When on, your app can let each player take name.yours.nim for their own wallet. First come, first served. You can turn it off any time.', subOpenSent: 'Sent; it changes in a few seconds',
    pickQ: 'Which name shows for you', pickNow: 'Showing', pickSet: 'Show this', pickSent: 'Sent. It changes when the transaction is in a block', pickDone: (n) => `You now show as ${n}`, pickHint: 'This name shows for your address in every app. Your other names keep working and still receive payments. Costs 1 luna.',
    subQ: (p) => `Give sub-rings under ${p}.nim`, subPh: 'name', subTo: 'Address or name.nim (empty = you)', subGive: (n) => `Give ${n}`, subLong: 'Too long: name + your name must be 22 letters or less', subTaken: 'Already taken', subBadTo: 'Address or name not found', subDone: (n) => `${n} is on its way`, subList: 'Given sub-rings', subNone: 'None yet',
    giftQ: 'Have a gift code?', giftPh: 'GIFT CODE', giftOk: (n) => `Gift code works: free (${n} left)`, giftBad: 'This code is not valid or has run out', giftShort: 'Gift codes work for names with 5 or more letters', giftFree: 'free',
    engrave: 'Engrave the ring', engraving: 'Engraving on chain…', yours: 'The ring is yours', closed: 'Ring registry opens soon', mine: 'Your rings',
    evSent: 'Sent', evSentSub: (n) => `on its way to ${n}`, evGot: 'Received', evGotSub: (n) => `from ${n}`, evPaid: 'Paid', evPaidSub: (n) => `${n} paid your request`,
    evSplit: (k, n) => `${k} of ${n} paid`, evSplitWait: (n) => `${n}’s stamp is waiting`, evSplitAll: 'Every stamp is in', evRingSub: (n) => `you are ${n} now`, paidWord: 'PAID',
    receiptT: 'Receipt', onChain: 'See it on chain', rejected: 'Cancelled in the wallet', failed: 'Something went wrong', notFound: 'Not found', tooLong: 'Note too long',
    sellTile: 'Sell', sellTileOn: 'For sale', sellT: 'Sell a name', sellNoName: 'You need a .nim name of your own to sell one.', sellOff: 'Not for sale', sellOn: (p, d) => `For sale · ${p} NIM · ${d} days left`,
    sellPrice: 'YOUR PRICE', sellNew: 'NEW PRICE', sellGo: 'Put up for sale', sellChange: 'Change the price', sellDown: 'Take down', sellSent: 'Sent. Waiting for the chain…', sellDone: (n) => `${n} is for sale`, sellDownDone: (n) => `${n} is no longer for sale`,
    sellHint: (d) => `Your price is written on chain with your own signature and shows to everyone. It comes down by itself after ${d} days; you can change it or take it down any time.`,
    sellSoon: 'A buyer reserves the name with a small deposit and then pays the rest, both straight to the seller’s wallet. When the price is paid the name moves to the buyer by itself.',
    sellSite: 'This name has a site in Hive. Whether the site is sold with it is your choice, made in your Hive panel.', sellSiteL: 'Open the cell',
    marketT: 'Names for sale', marketHint: 'Names their owners put up for sale. The price is the owner’s own, written on chain.', marketSite: 'With a site', marketName: 'Name only', marketNone: 'Nothing for sale here right now.', marketLeft: (d) => `${d} days left`, marketMine: 'yours', marketSee: 'see in Hive',
    giveT: 'Give a name away', giveL: 'Give this name to someone', giveOff: 'Yours', giveOn: 'Offered, waiting for the other side', giveTo: 'TO WHOM', giveGo: 'Offer the name', giveSure: (n, w) => `Yes: offer ${n} to ${w}`,
    giveHint: (h, d) => `Nothing moves until they accept. They can accept ${h} hours after your offer and have ${d} days; until then you can take the offer back. Once they accept, the name is theirs for good.`,
    giveSite: 'This name has a cell in Hive. Your signed settings, your own server link and custom domains end when the name moves. An uploaded site and its data go along only if the name is on sale together with its site; otherwise they are set aside and the new owner starts with an empty cell.',
    giveLong: 'This name is too long for a transfer note.', giveSelf: 'That is your own wallet.', giveWaits: (h) => `They can accept in ${h} h`, giveReady: (d) => `Can be accepted now · ${d} days left`,
    giveBack: 'Take the offer back', giveBackHint: 'Changed your mind, or the wrong person? Take it back before they accept.', giveDone: (n) => `${n} is offered`, giveBackDone: (n) => `The offer for ${n} is taken back`,
    takeT: 'Names offered to you', takeBanner: (n) => `${n} is offered to you`, takeBannerS: 'Open to see and accept', takeHint: (h) => `Someone offered you a name. You can accept ${h} hours after the offer; only your acceptance moves it. If you do nothing, nothing happens.`,
    takeFrom: (w) => `from ${w}`, takeWaits: (h) => `You can accept in ${h} h`, takeGo: 'Accept', takeNone: 'No names are offered to you right now.', takeDone: (n) => `${n} is yours now`,
    handed: (d) => (d < 1 ? 'This ring changed hands today. Check it is still the person you mean.' : `This ring changed hands ${d} days ago. Check it is still the person you mean.`),
    buyT: 'Buy a name', buyGo: 'Buy', buySeller: 'The seller’s wallet', buyPrice: 'Price', buyDep: 'Deposit to reserve', buyPaid: 'Paid so far', buyRest: 'Left to pay',
    buyHint: (m) => `Two steps. First you reserve the name with the deposit: for ${m} minutes it is held for you alone and the price cannot change. Then you pay the rest and the name is yours. Both payments go straight to the seller; the deposit is part of the price and is not returned if you do not finish.`,
    buyMineHint: (m) => `Reserved for you: ${m} min left. Pay the rest now and the name moves to your wallet.`, buyHeld: (m) => `Someone else has reserved this name for ${m} more minutes. If they do not finish, it is free again.`,
    buyOffered: 'The owner has offered this name to someone, so it cannot be reserved right now.', buyHold: (d) => `Reserve · ${d} NIM`, buySure: (d, w) => `Yes: send ${d} NIM to ${w}`, buyPay: (r) => `Pay the rest · ${r} NIM`,
    buyLost: 'Someone reserved it a moment before you. Your deposit went to the seller; ask them about it, or try again when the name is free.', buyGone: 'This name is not for sale right now.', buyDone: (n) => `${n} is yours now`, heldTag: (m) => `reserved · ${m} min`,
  },
  es: {
    app: 'Pigeon', tagline: 'La nueva forma de Nimiq', send: 'Enviar', request: 'Pedir', split: 'Dividir', ring: 'Tu anillo',
    noRing: 'Aún sin anillo', letters: 'Cartas para ti', noLetters: 'No hay cartas esta semana.',
    openInPay: 'Abre esta app en Nimiq Pay para enviar y recibir.', retry: 'Reintentar', flyHome: 'Pigeon vuela dentro de la billetera Nimiq Pay.', scanQr: 'Escanéalo con tu teléfono y Pigeon se abre en Nimiq Pay.', openPay: 'Abrir en Nimiq Pay', noPay: '¿Aún no tienes Nimiq Pay?', connecting: 'Conectando con la red Nimiq…', walletWait: 'Conectando con Nimiq Pay…',
    write: 'Escribe una carta', to: 'PARA', toHint: 'nombre.nim o dirección NQ', ringOk: 'El anillo coincide', plain: 'Dirección sin anillo', noName: 'Nadie lleva este anillo', moved: 'Dirección de bóveda: se envía a la billetera de su dueño',
    stampHint: 'La imagen del sello es única de esta dirección. Comprueba que coincide con la de la pantalla de tu amigo.',
    recent: 'Recientes', alike: (n) => `Se parece a ${n}.nim: mira la imagen`,
    notePh: 'Añade una nota', noteHint: 'La nota se escribe en la cadena. Cualquiera puede leerla.', seal: 'Sellar y volar', sending: 'Esperando a tu billetera…',
    delivered: 'ENTREGADO · CORREO NIMIQ · ', note: 'Nota', fee: 'Comisión', tx: 'Transacción', share: 'Compartir', done: 'Listo',
    tie: 'Átale una nota a la pata', amount: 'CANTIDAD', what: 'PARA QUÉ', create: 'Atar la nota',
    reqHint: 'Quien reciba el enlace verá tu paloma en su ventana. Cuando pague, vuelve volando a ti.',
    copy: 'Copiar', copied: 'Copiado', waiting: 'Esperando', paid: 'Pagado', partial: 'Pago parcial', atWindow: 'La paloma en la ventana', back: 'De vuelta contigo',
    splitT: 'Dividir la carta', people: 'QUIÉN PAGA', addPerson: 'nombre.nim o un nombre', add: 'Añadir', includeMe: 'Yo también pago mi parte', splitIt: 'Separar en sellos',
    stampsOf: (n, s, k) => `${n} sellos · ${s} NIM cada uno · ${k}/${n} matasellados`, nudge: 'Recordar', splitHint: 'Cada persona que paga recibe un matasellos en su sello. Cuando todos están matasellados, la carta está completa.',
    paidMark: 'PAGADO · PAGADO · ', sentYou: 'te envió una carta', ringIs: (n) => `El anillo coincide con ${n}`, noRingWarn: 'Sin anillo. Confirma la dirección con esa persona.',
    notNow: 'Ahora no', pay: 'Pagar', alreadyPaid: 'Esta carta ya está pagada.',
    fakeT: (n) => `Esta paloma no es ${n}.nim`, fakeP: (n) => `La carta dice venir de <b>${n}</b>, pero su anillo pertenece a otra dirección.`,
    should: 'Debería ser', arrived: 'Llegó', noMatch: 'el anillo no coincide', blocked: 'Pago bloqueado', fakeHint: 'Pregúntale por otra vía. La paloma fue devuelta.', goBack: 'Volver',
    ringT: 'Ponle un anillo a tu paloma', free: 'Este anillo está libre', taken: (a) => `Lo tiene ${a}`, reserved: 'Reservado', invalid: 'Solo letras, números y guiones simples',
    price: 'Grabado', forever: 'Duración', foreverV: 'Para siempre', how: 'Cómo', howV: 'Nota', rule: 'Regla', ruleV: 'Gana el primero en la cadena',
    ringHint: 'Con un anillo tus amigos te encuentran por tu nombre, y tu paloma siempre llega a la ventana correcta.',
    hiveT: (n) => `${n}.nim tiene una celda en Hive`, hiveS: 'Tu sitio, una tienda, una caja QR, propinas.', siteAddT: 'Tu celda en Hive está lista: pon tu sitio en ella', siteAddS: 'Sube tu sitio o enlaza el que ya tienes con una línea. Se abre con tu nombre.', sdkL: '¿Creas una app? El SDK está en GitHub', freeB: 'Gratis hasta el 11 nov', upFree: 'Sube tu sitio gratis hasta el 11 de noviembre.', up: 'Sube tu sitio: va en la ventana y se abre con tu nombre.', haveSite: '¿Ya tienes un sitio? Enlázalo con una línea', liveT: (n) => `${n}.nim está en línea`, liveS: (v, b) => `Hoy ${v} visitantes · ${b} abejas`, seeHive: 'Verlo en la colmena', openSite: 'Abrir el sitio', hiveTile: 'Hive', payL: 'Acepta pagos en NIM en tu sitio con una línea',
    subOpenOn: 'Los jugadores pueden tomar su propio subanillo: SÍ', subOpenOff: 'Los jugadores pueden tomar su propio subanillo: NO', subOpenHint: 'Si está activado, tu app puede dejar que cada jugador tome nombre.tuyo.nim para su propia billetera. El primero que llega se lo queda. Puedes desactivarlo cuando quieras.', subOpenSent: 'Enviado; cambia en unos segundos',
    pickQ: 'Qué nombre se muestra para ti', pickNow: 'Se muestra', pickSet: 'Mostrar este', pickSent: 'Enviado. Cambia cuando la transacción entre en un bloque', pickDone: (n) => `Ahora te muestras como ${n}`, pickHint: 'Este nombre se muestra para tu dirección en todas las apps. Tus otros nombres siguen funcionando y recibiendo pagos. Cuesta 1 luna.',
    subQ: (p) => `Dar subanillos bajo ${p}.nim`, subPh: 'nombre', subTo: 'Dirección o nombre.nim (vacío = tú)', subGive: (n) => `Dar ${n}`, subLong: 'Demasiado largo: el nombre + tu nombre deben tener 22 letras o menos', subTaken: 'Ya está tomado', subBadTo: 'No se encontró la dirección o el nombre', subDone: (n) => `${n} está en camino`, subList: 'Subanillos dados', subNone: 'Ninguno todavía',
    giftQ: '¿Tienes un código de regalo?', giftPh: 'CÓDIGO DE REGALO', giftOk: (n) => `El código funciona: gratis (quedan ${n})`, giftBad: 'Este código no es válido o se agotó', giftShort: 'Los códigos de regalo valen para nombres de 5 letras o más', giftFree: 'gratis',
    engrave: 'Grabar el anillo', engraving: 'Grabando en la cadena…', yours: 'El anillo es tuyo', closed: 'El registro de anillos abre pronto', mine: 'Tus anillos',
    evSent: 'Enviado', evSentSub: (n) => `en camino a ${n}`, evGot: 'Recibido', evGotSub: (n) => `de ${n}`, evPaid: 'Pagado', evPaidSub: (n) => `${n} pagó tu pedido`,
    evSplit: (k, n) => `${k} de ${n} pagaron`, evSplitWait: (n) => `El sello de ${n} está esperando`, evSplitAll: 'Todos los sellos están', evRingSub: (n) => `ahora eres ${n}`, paidWord: 'PAGADO',
    receiptT: 'Recibo', onChain: 'Verlo en la cadena', rejected: 'Cancelado en la billetera', failed: 'Algo salió mal', notFound: 'No encontrado', tooLong: 'Nota demasiado larga',
    sellTile: 'Vender', sellTileOn: 'En venta', sellT: 'Vender un nombre', sellNoName: 'Necesitas un nombre .nim propio para vender uno.', sellOff: 'No está en venta', sellOn: (p, d) => `En venta · ${p} NIM · quedan ${d} días`,
    sellPrice: 'TU PRECIO', sellNew: 'NUEVO PRECIO', sellGo: 'Poner en venta', sellChange: 'Cambiar el precio', sellDown: 'Retirar', sellSent: 'Enviado. Esperando a la cadena…', sellDone: (n) => `${n} está en venta`, sellDownDone: (n) => `${n} ya no está en venta`,
    sellHint: (d) => `Tu precio se escribe en la cadena con tu propia firma y lo ve todo el mundo. Se retira solo a los ${d} días; puedes cambiarlo o retirarlo cuando quieras.`,
    sellSoon: 'El comprador reserva el nombre con una pequeña señal y luego paga el resto, todo directo a la billetera del vendedor. Cuando el precio está pagado, el nombre pasa solo al comprador.',
    sellSite: 'Este nombre tiene un sitio en Hive. Si el sitio se vende con él lo decides tú, en tu panel de Hive.', sellSiteL: 'Abrir la celda',
    marketT: 'Nombres en venta', marketHint: 'Nombres que sus dueños han puesto en venta. El precio es del dueño, escrito en la cadena.', marketSite: 'Con sitio', marketName: 'Solo el nombre', marketNone: 'Ahora mismo no hay nada en venta aquí.', marketLeft: (d) => `quedan ${d} días`, marketMine: 'tuyo', marketSee: 'ver en Hive',
    giveT: 'Ceder un nombre', giveL: 'Ceder este nombre a alguien', giveOff: 'Tuyo', giveOn: 'Ofrecido, esperando a la otra parte', giveTo: 'A QUIÉN', giveGo: 'Ofrecer el nombre', giveSure: (n, w) => `Sí: ofrecer ${n} a ${w}`,
    giveHint: (h, d) => `Nada se mueve hasta que lo acepte. Puede aceptar ${h} horas después de tu oferta y tiene ${d} días; hasta entonces puedes retirarla. Cuando acepte, el nombre es suyo para siempre.`,
    giveSite: 'Este nombre tiene una celda en Hive. Tus ajustes firmados, el enlace a tu propio servidor y los dominios propios terminan cuando el nombre cambia de dueño. Un sitio subido y sus datos solo le acompañan si el nombre está en venta junto con su sitio; si no, se apartan y el nuevo dueño empieza con la celda vacía.',
    giveLong: 'Este nombre es demasiado largo para una nota de cesión.', giveSelf: 'Esa es tu propia billetera.', giveWaits: (h) => `Podrá aceptar en ${h} h`, giveReady: (d) => `Ya se puede aceptar · quedan ${d} días`,
    giveBack: 'Retirar la oferta', giveBackHint: '¿Cambiaste de idea o era otra persona? Retírala antes de que acepte.', giveDone: (n) => `${n} está ofrecido`, giveBackDone: (n) => `La oferta de ${n} se ha retirado`,
    takeT: 'Nombres que te ofrecen', takeBanner: (n) => `Te ofrecen ${n}`, takeBannerS: 'Abre para verlo y aceptar', takeHint: (h) => `Alguien te ha ofrecido un nombre. Puedes aceptar ${h} horas después de la oferta; solo tu aceptación lo mueve. Si no haces nada, no pasa nada.`,
    takeFrom: (w) => `de ${w}`, takeWaits: (h) => `Podrás aceptar en ${h} h`, takeGo: 'Aceptar', takeNone: 'Ahora mismo nadie te ofrece un nombre.', takeDone: (n) => `${n} ya es tuyo`,
    handed: (d) => (d < 1 ? 'Este anillo cambió de dueño hoy. Comprueba que sigue siendo quien crees.' : `Este anillo cambió de dueño hace ${d} días. Comprueba que sigue siendo quien crees.`),
    buyT: 'Comprar un nombre', buyGo: 'Comprar', buySeller: 'Billetera del vendedor', buyPrice: 'Precio', buyDep: 'Señal para reservar', buyPaid: 'Pagado hasta ahora', buyRest: 'Falta por pagar',
    buyHint: (m) => `Dos pasos. Primero reservas el nombre con la señal: durante ${m} minutos queda solo para ti y el precio no puede cambiar. Luego pagas el resto y el nombre es tuyo. Los dos pagos van directos al vendedor; la señal es parte del precio y no se devuelve si no terminas.`,
    buyMineHint: (m) => `Reservado para ti: quedan ${m} min. Paga el resto ahora y el nombre pasa a tu billetera.`, buyHeld: (m) => `Otra persona ha reservado este nombre durante ${m} minutos más. Si no termina, vuelve a quedar libre.`,
    buyOffered: 'El dueño ha ofrecido este nombre a alguien, así que ahora no se puede reservar.', buyHold: (d) => `Reservar · ${d} NIM`, buySure: (d, w) => `Sí: enviar ${d} NIM a ${w}`, buyPay: (r) => `Pagar el resto · ${r} NIM`,
    buyLost: 'Alguien lo reservó un momento antes que tú. Tu señal fue al vendedor; háblalo con él o inténtalo de nuevo cuando el nombre quede libre.', buyGone: 'Este nombre no está en venta ahora.', buyDone: (n) => `${n} ya es tuyo`, heldTag: (m) => `reservado · ${m} min`,
  },
  tr: {
    app: 'Güvercin', tagline: 'Nimiq’in yeni formu', send: 'Gönder', request: 'İste', split: 'Böl', ring: 'Halka al',
    noRing: 'Henüz halka yok', letters: 'Sana gelen mektuplar', noLetters: 'Bu hafta mektup yok.',
    openInPay: 'Gönderip almak için bu uygulamayı Nimiq Pay içinde aç.', retry: 'Tekrar dene', flyHome: 'Güvercin, Nimiq Pay cüzdanının içinde uçar.', scanQr: 'Telefonunla okut, Güvercin Nimiq Pay’de açılsın.', openPay: 'Nimiq Pay’de aç', noPay: 'Nimiq Pay yok mu?', connecting: 'Nimiq ağına bağlanılıyor…', walletWait: 'Nimiq Pay’e bağlanılıyor…',
    write: 'Mektup yaz', to: 'KİME', toHint: 'isim.nim ya da NQ adresi', ringOk: 'Halkası tutuyor', plain: 'Düz adres, halkası yok', noName: 'Bu halkayı takan yok', moved: 'Cüzdan kasası adresi: sahibinin cüzdanına gidecek',
    stampHint: 'Puldaki resim bu adrese özel. Arkadaşının ekranındakiyle aynı mı, bir bak.',
    recent: 'Son kişiler', alike: (n) => `${n}.nim ile çok benziyor — resme bir bak`,
    notePh: 'Bir not ekle', noteHint: 'Not zincire yazılır, herkes görebilir.', seal: 'Mühürle ve uçur', sending: 'Cüzdanın onayı bekleniyor…',
    delivered: 'ULAŞTI · NIMIQ POSTASI · ', note: 'Not', fee: 'Ücret', tx: 'İşlem', share: 'Paylaş', done: 'Tamam',
    tie: 'Ayağına not bağla', amount: 'TUTAR', what: 'NE İÇİN', create: 'Notu bağla',
    reqHint: 'Linki kime yollarsan güvercin onun penceresine konar. Ödeyince sana döner.',
    copy: 'Kopyala', copied: 'Kopyalandı', waiting: 'Bekliyor', paid: 'Ödendi', partial: 'Kısmen', atWindow: 'Güvercin pencerede', back: 'Sana döndü',
    splitT: 'Mektubu böl', people: 'KİMLER ÖDER', addPerson: 'isim.nim ya da bir ad', add: 'Ekle', includeMe: 'Ben de pay ödüyorum', splitIt: 'Pullara ayır',
    stampsOf: (n, s, k) => `${n} pul · kişi başı ${s} NIM · ${k}/${n} damgalandı`, nudge: 'Hatırlat', splitHint: 'Ödeyen her kişinin pulu damgalanır. Hepsi damgalanınca mektup tamamlanır.',
    paidMark: 'ÖDENDİ · ÖDENDİ · ', sentYou: 'sana mektup yolladı', ringIs: (n) => `Halkası ${n} ile eşleşiyor`, noRingWarn: 'Halkası yok. Adresi kişiyle kontrol et.',
    notNow: 'Şimdi değil', pay: 'öde', alreadyPaid: 'Bu mektup zaten ödendi.',
    fakeT: (n) => `Bu güvercinin halkası ${n}.nim değil`, fakeP: (n) => `Mektup <b>${n}</b> adına geliyor ama güvercinin halkası başka bir adrese ait.`,
    should: 'Olması gereken', arrived: 'Gelen güvercin', noMatch: 'halka tutmuyor', blocked: 'Ödeme kapatıldı', fakeHint: 'Kişiye başka bir yoldan sor. Güvercin geri gönderildi.', goBack: 'Geri dön',
    ringT: 'Güvercinine halka taktır', free: 'Bu halka boşta', taken: (a) => `${a} takıyor`, reserved: 'Ayrılmış', invalid: 'Yalnız harf, rakam ve tek tire',
    price: 'Kazıma ücreti', forever: 'Süre', foreverV: 'Süresiz', how: 'Nasıl', howV: 'Nota', rule: 'Kural', ruleV: 'Zincirde ilk yazan alır',
    ringHint: 'Halka takılınca arkadaşların seni isminle bulur; güvercinin hep doğru pencereye konar.',
    hiveT: (n) => `${n}.nim için Hive'da peteğin var`, hiveS: 'Siten, dükkânın, QR kasa, bahşiş.', siteAddT: 'Hive’da peteğin hazır: siteni koy', siteAddS: 'Siteni yükle ya da var olan siteni tek satırla bağla. İsminle açılır.', sdkL: 'Uygulama mı yapıyorsun? SDK GitHub’da', freeB: '11 Kasım’a kadar ücretsiz', upFree: '11 Kasım’a kadar siteni ücretsiz yükle.', up: 'Siteni yükle: vitrine çıkar, isminle açılır.', haveSite: 'Siten zaten var mı? Tek satırla bağla', liveT: (n) => `${n}.nim yayında`, liveS: (v, b) => `Bugün ${v} ziyaretçi · ${b} arı`, seeHive: 'Kovanda gör', openSite: 'Siteyi aç', hiveTile: 'Kovan', payL: 'Sitende tek satırla NIM ödemesi al',
    subOpenOn: 'Oyuncular kendi alt halkasını alabilir: AÇIK', subOpenOff: 'Oyuncular kendi alt halkasını alabilir: KAPALI', subOpenHint: 'Açıkken uygulaman her oyuncuya isim.senin.nim halkasını kendi cüzdanına aldırabilir. İlk alan kazanır. İstediğin zaman kapatırsın.', subOpenSent: 'Gönderildi; birkaç saniyede değişir',
    pickQ: 'Hangi ismin görünsün', pickNow: 'Görünen', pickSet: 'Bunu göster', pickSent: 'Gönderildi. İşlem bloğa girince değişir', pickDone: (n) => `Artık ${n} olarak görünüyorsun`, pickHint: 'Bu isim her uygulamada adresinin yanında görünür. Diğer isimlerin çalışmaya ve para almaya devam eder. 1 luna tutar.',
    subQ: (p) => `${p}.nim altında halka ver`, subPh: 'isim', subTo: 'Adres ya da isim.nim (boş = sen)', subGive: (n) => `${n} ver`, subLong: 'Çok uzun: isim + senin ismin en çok 22 harf olmalı', subTaken: 'Bu alt halka alınmış', subBadTo: 'Adres ya da isim bulunamadı', subDone: (n) => `${n} yolda`, subList: 'Verdiğin alt halkalar', subNone: 'Henüz yok',
    giftQ: 'Hediye kodun var mı?', giftPh: 'HEDİYE KODU', giftOk: (n) => `Hediye kodu geçerli: bedava (${n} hak kaldı)`, giftBad: 'Bu kod geçerli değil ya da hakkı bitti', giftShort: 'Hediye kodu 5 ve daha uzun isimlerde geçer', giftFree: 'bedava',
    engrave: 'Halkayı taktır', engraving: 'Zincire kazınıyor…', yours: 'Halka artık senin', closed: 'Halka defteri yakında açılıyor', mine: 'Halkaların',
    evSent: 'Uçtu', evSentSub: (n) => `${n} yolda`, evGot: 'Geldi', evGotSub: (n) => `Gönderen: ${n}`, evPaid: 'Ödendi', evPaidSub: (n) => `${n} isteğini ödedi`,
    evSplit: (k, n) => `${k}/${n} ödedi`, evSplitWait: (n) => `Bekleyen pul: ${n}`, evSplitAll: 'Bütün pullar damgalandı', evRingSub: (n) => `Yeni adın: ${n}`, paidWord: 'ÖDENDİ',
    receiptT: 'Makbuz', onChain: 'Zincirde gör', rejected: 'Cüzdanda vazgeçildi', failed: 'Bir şey ters gitti', notFound: 'Bulunamadı', tooLong: 'Not çok uzun',
    sellTile: 'Sat', sellTileOn: 'Satışta', sellT: 'İsim sat', sellNoName: 'İsim satmak için önce kendi .nim ismin olmalı.', sellOff: 'Satılık değil', sellOn: (p, d) => `Satılık · ${p} NIM · ${d} gün kaldı`,
    sellPrice: 'FİYATIN', sellNew: 'YENİ FİYAT', sellGo: 'Satılığa çıkar', sellChange: 'Fiyatı değiştir', sellDown: 'Satıştan kaldır', sellSent: 'Gönderildi. Zincir bekleniyor…', sellDone: (n) => `${n} satılığa çıktı`, sellDownDone: (n) => `${n} satıştan kalktı`,
    sellHint: (d) => `Fiyatın kendi imzanla zincire yazılır, herkes görür. ${d} gün sonra kendiliğinden kalkar; istediğin an değiştirir ya da kaldırırsın.`,
    sellSoon: 'Alıcı ismi küçük bir kaporayla ayırır, sonra kalanı öder; ikisi de doğrudan satıcının cüzdanına gider. Fiyat ödenince isim kendiliğinden alıcıya geçer.',
    sellSite: 'Bu ismin Kovan’da sitesi var. Site isimle birlikte mi satılsın, onu Kovan’daki panelinden sen seçersin.', sellSiteL: 'Peteği aç',
    marketT: 'Satılık isimler', marketHint: 'Sahiplerinin satılığa çıkardığı isimler. Fiyatı sahibi koyar, zincirde yazılıdır.', marketSite: 'Sitesi olanlar', marketName: 'Sadece isim', marketNone: 'Şu an burada satılık yok.', marketLeft: (d) => `${d} gün kaldı`, marketMine: 'senin', marketSee: 'Kovan’da gör',
    giveT: 'İsmi devret', giveL: 'Bu ismi birine devret', giveOff: 'Senin', giveOn: 'Teklif edildi, karşı taraf bekleniyor', giveTo: 'KİME', giveGo: 'İsmi teklif et', giveSure: (n, w) => `Evet: ${n} ismini ${w} için teklif et`,
    giveHint: (h, d) => `O kabul edene kadar hiçbir şey taşınmaz. Teklifinden ${h} saat sonra kabul edebilir, ${d} günü var; o zamana kadar teklifi geri alabilirsin. Kabul edince isim kalıcı olarak onundur.`,
    giveSite: 'Bu ismin Kovan’da peteği var. İsim el değiştirince imzalı ayarların, kendi sunucu bağlantın ve özel alan adların sona erer. Yüklü site ve verileri yalnız isim sitesiyle birlikte satılıktaysa beraber gider; değilse kenara alınır, yeni sahip boş petekle başlar.',
    giveLong: 'Bu isim devir notuna sığmayacak kadar uzun.', giveSelf: 'Bu senin kendi cüzdanın.', giveWaits: (h) => `${h} saat sonra kabul edebilir`, giveReady: (d) => `Şimdi kabul edilebilir · ${d} gün kaldı`,
    giveBack: 'Teklifi geri al', giveBackHint: 'Vazgeçtin mi, yanlış kişi mi? O kabul etmeden geri al.', giveDone: (n) => `${n} teklif edildi`, giveBackDone: (n) => `${n} teklifi geri alındı`,
    takeT: 'Sana teklif edilen isimler', takeBanner: (n) => `${n} sana teklif edildi`, takeBannerS: 'Görmek ve kabul etmek için aç', takeHint: (h) => `Biri sana isim teklif etti. Tekliften ${h} saat sonra kabul edebilirsin; ismi yalnız senin kabulün taşır. Bir şey yapmazsan hiçbir şey olmaz.`,
    takeFrom: (w) => `gönderen: ${w}`, takeWaits: (h) => `${h} saat sonra kabul edebilirsin`, takeGo: 'Kabul et', takeNone: 'Şu an sana teklif edilen isim yok.', takeDone: (n) => `${n} artık senin`,
    handed: (d) => (d < 1 ? 'Bu halka bugün el değiştirdi. Hâlâ düşündüğün kişi mi, bir bak.' : `Bu halka ${d} gün önce el değiştirdi. Hâlâ düşündüğün kişi mi, bir bak.`),
    buyT: 'İsim satın al', buyGo: 'Satın al', buySeller: 'Satıcının cüzdanı', buyPrice: 'Fiyat', buyDep: 'Ayırma kaporası', buyPaid: 'Şimdiye kadar ödenen', buyRest: 'Kalan',
    buyHint: (m) => `İki adım. Önce kaporayla ismi ayırırsın: ${m} dakika yalnız senin için tutulur, fiyat değişemez. Sonra kalanı ödersin, isim senin olur. İki ödeme de doğrudan satıcıya gider; kapora fiyata dahildir, işi bitirmezsen geri dönmez.`,
    buyMineHint: (m) => `Senin için ayrıldı: ${m} dk kaldı. Kalanı şimdi öde, isim cüzdanına geçsin.`, buyHeld: (m) => `Bu ismi başkası ${m} dakika daha ayırmış. Bitirmezse yeniden boşa çıkar.`,
    buyOffered: 'Sahibi bu ismi birine devretmeyi teklif etmiş; şu an ayrılamaz.', buyHold: (d) => `Ayır · ${d} NIM`, buySure: (d, w) => `Evet: ${w} adresine ${d} NIM gönder`, buyPay: (r) => `Kalanı öde · ${r} NIM`,
    buyLost: 'Biri senden bir an önce ayırdı. Kaporan satıcıya gitti; onunla konuş ya da isim boşa çıkınca yeniden dene.', buyGone: 'Bu isim şu an satılık değil.', buyDone: (n) => `${n} artık senin`, heldTag: (m) => `ayrıldı · ${m} dk`,
  },
};
let T = TEXTS[lang];
function setLang(l, chosen) { if (!l || (savedLang && !chosen) || pickLang(l) === lang) return; lang = pickLang(l); T = TEXTS[lang]; document.documentElement.lang = lang; }
const markPay = () => document.documentElement.classList.add('inpay');
let fullHeight = 0;
const keyboardCheck = () => {
  const h = Math.round(window.visualViewport?.height || innerHeight);
  if (h > fullHeight) fullHeight = h;
  document.documentElement.classList.toggle('typing', h < fullHeight - 120);
  keepVisible();
};
function keepVisible() {
  const el = document.activeElement;
  if (!el || !el.matches?.('input, textarea')) return;
  setTimeout(() => {
    const bar = document.getElementById('bar');
    const limit = bar && bar.children.length ? bar.getBoundingClientRect().top - 12 : (window.visualViewport?.height || innerHeight) - 12;
    const r = el.getBoundingClientRect();
    if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit, behavior: 'smooth' });
    else if (r.top < 12) window.scrollBy({ top: r.top - 12, behavior: 'smooth' });
  }, 250);
}
document.addEventListener('focusin', keepVisible);
addEventListener('resize', keyboardCheck);
window.visualViewport?.addEventListener('resize', keyboardCheck);
addEventListener('orientationchange', () => { fullHeight = 0; setTimeout(keyboardCheck, 300); });
keyboardCheck();
if (window.nimiq || window.nimiqPay || window.ReactNativeWebView) markPay();

const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const API = LOCAL ? '' : 'https://api.heylogram.com/pigeon';
const SITE = 'https://pigeon.heylogram.com';
const HIVE_SITE = 'https://hive.heylogram.com';
// Profile: the display name and short line a name's owner signed in Hive (settings "profil.ad" and "tanitim").
// Shown small, under the .nim name and never instead of it: a display name can say anything, the ring cannot.
const HIVE_API = 'https://api.heylogram.com/hive';
const profiles = new Map();
function profileOf(name) {
  const n = String(name || '').split('.')[0];
  if (!n) return Promise.resolve(null);
  if (!profiles.has(n)) profiles.set(n, fetch(`${HIVE_API}/api/ayar/${encodeURIComponent(n)}`).then((r) => (r.ok ? r.json() : null)).then((j) => {
    const a = j?.ayar || {}, ad = typeof a['profil.ad'] === 'string' ? a['profil.ad'].trim().slice(0, 40) : '', line = typeof a.tanitim === 'string' ? a.tanitim.trim().slice(0, 160) : '';
    return ad || line ? { ad, line } : null;
  }).catch(() => null));
  return profiles.get(n);
}
const profileHtml = (pr) => pr ? `<span class="prof">${pr.ad ? `<b>${esc(pr.ad)}</b>` : ''}${pr.line ? `<small>${esc(pr.line)}</small>` : ''}</span>` : '';   // every name gets a cell there: site, shop, QR till
const SDK_URL = 'https://github.com/jakalijey/pigeon/tree/main/sdk';
const PAY_URL = 'https://github.com/jakalijey/pigeon/tree/main/sdk#a-pay-button-nim-pay';
const FREE = () => Date.now() < Date.UTC(2026, 10, 11, 23, 59, 59);   // free site upload offer; after it the cards drop the "free" line
const ARROW = () => ICON('<path d="M9 6l6 6-6 6"/>');
// the Hive card on the home screen says what fits the cell: no site yet / site live (visits, bees, pay button).
// It always leads to the cell in Hive; a live site is a link under it (for the pigeon name that site is this very app)
let hiveList = null;
async function hiveCell(name) {
  if (!hiveList) { try { const r = await fetch('https://api.heylogram.com/hive/api/hive'); hiveList = (await r.json()).petekler || []; } catch { return undefined; } }
  return hiveList.find((p) => p.isim === name);
}
function hiveCard(name, cell) {
  const cellUrl = `${HIVE_SITE}/#n=${encodeURIComponent(name)}`;
  if (cell && cell.site && cell.site.adres) {
    return `<a class="hivecard live" href="${cellUrl}" target="_blank" rel="noopener"><span class="hx"></span><span><b>${esc(T.liveT(name))}</b><small>${esc(T.liveS(cell.ziyaret?.bugun || 0, cell.kullanici || 0))}</small></span><span class="ar">${ARROW()}</span></a>
<div class="hivelinks"><a href="${esc(cell.site.adres)}" target="_blank" rel="noopener">${esc(T.openSite)}</a><a href="${PAY_URL}" target="_blank" rel="noopener">${esc(T.payL)}</a></div>`;
  }
  const sub = cell === undefined ? T.hiveS : (FREE() ? T.upFree : T.up);
  return `<a class="hivecard" href="${cellUrl}" target="_blank" rel="noopener"><span class="hx"></span><span><b>${esc(T.hiveT(name))}</b><small>${esc(sub)}</small></span><span class="ar">${ARROW()}</span></a>
${cell === undefined ? '' : `<div class="hivelinks"><a href="${cellUrl}" target="_blank" rel="noopener">${esc(T.haveSite)}</a></div>`}`;
}
const IN_FRAME = (() => { try { return window.parent !== window; } catch { return true; } })();
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const compact = (a) => String(a || '').replace(/\s/g, '').toUpperCase();
const pretty = (a) => compact(a).replace(/(.{4})/g, '$1 ').trim();
const short = (a) => { const c = pretty(a); return c ? c.slice(0, 9) + ' … ' + c.slice(-4) : ''; };
// receipts: every payment links to its transaction on chain (nimiq.watch block explorer)
const isHash = (h) => /^[0-9a-f]{64}$/i.test(String(h || ''));
const txUrl = (h) => 'https://nimiq.watch/#' + String(h).toLowerCase();
const txLink = (h) => isHash(h) ? `<a class="txl mono" href="${txUrl(h)}" target="_blank" rel="noopener" title="${esc(T.onChain)}">${esc(h.slice(0, 4) + ' ' + h.slice(4, 8) + ' … ' + h.slice(-4))} ↗</a>` : '';
function paidSlip(r) {
  return `<div class="slip receiptslip"><div class="rt">${esc(T.receiptT)}</div><dl>${r.payments.map((p) => `<dt>${esc(p.fromName ? p.fromName + '.nim' : short(p.from))}</dt><dd>${nim(p.value)} NIM${p.time ? `<small>${esc(dateParts(p.time).join(' · '))}</small>` : ''}${txLink(p.hash)}</dd>`).join('')}</dl></div>`;
}
// Nimiq address: its own alphabet (no I, O, W, Z) + IBAN mod-97 checksum, so no payment or sub-ring goes to a mistyped address
const isAddr = (a) => {
  const c = compact(a);
  if (!/^NQ[0-9]{2}[0-9A-HJ-NP-VXY]{32}$/.test(c)) return false;
  let r = 0;
  for (const ch of c.slice(4) + c.slice(0, 4)) { const v = /[0-9]/.test(ch) ? ch : String(ch.charCodeAt(0) - 55); for (const d of v) r = (r * 10 + +d) % 97; }
  return r === 1;
};
const nim = (luna, digits = 5) => (Number(luna || 0) / 1e5).toLocaleString(LOCALE[lang], { maximumFractionDigits: digits });
const toLuna = (v) => { const n = Number(String(v || '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(n * 1e5) : 0; };
const bytes = (s) => new TextEncoder().encode(s).length;
const clip = (s, max = 64) => { let out = ''; for (const ch of s) { if (bytes(out + ch) > max) break; out += ch; } return out; };
const ICON = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const CHECK = ICON('<path d="M5 12.5l4.5 4.5L19 7.5"/>');
const dateParts = (t = Date.now()) => { const d = new Date(t); return [d.toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'short' }).replace('.', '').toLocaleUpperCase(LOCALE[lang]), d.toLocaleTimeString(LOCALE[lang], { hour: '2-digit', minute: '2-digit' })]; };
const green = () => getComputedStyle(document.documentElement).getPropertyValue('--green').trim() || '#14907E';

let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2200); }

async function api(path, body) {
  for (let i = 0; i < 20; i++) {
    const r = await fetch(API + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
    if (r.status === 503) { if (i === 1) toast(T.connecting); await new Promise((ok) => setTimeout(ok, 2000)); continue; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'http'), { status: r.status });
    return j;
  }
  throw new Error('syncing');
}

let identicons;
let idSeq = 0;
const idCache = new Map();
async function identicon(addr) {
  const key = compact(addr);
  if (!idCache.has(key)) {
    identicons ||= globalThis.__identicons ? Promise.resolve(globalThis.__identicons) : import(new URL('identicons.js', document.baseURI).href).then((m) => m.default);
    idCache.set(key, identicons.then((I) => I.svg(pretty(key))));
  }
  return (await idCache.get(key)).replace(/hexagon-clip-\d+/g, () => 'hc' + idSeq++);
}
const idn = (addr, size) => `<i class="idn" data-a="${esc(compact(addr))}" style="width:${size}px;height:${size}px"></i>`;
function paintIdenticons(root = document) {
  for (const el of root.querySelectorAll('.idn[data-a]')) {
    const a = el.dataset.a; el.removeAttribute('data-a');
    if (isAddr(a)) identicon(a).then((svg) => { el.innerHTML = svg; }).catch(() => {});
  }
}

const bridge = (() => {
  let seq = 0, found = null;
  const waiting = new Map();
  addEventListener('message', (e) => {
    const v = e.data;
    if (e.source !== window.parent || !v || v.tur !== 'hl-nimiq' || v.islem !== 'sonuc') return;
    const w = waiting.get(v.id); if (!w) return; waiting.delete(v.id);
    v.ok ? w.ok(v.sonuc) : w.no(Object.assign(new Error(v.hata?.mesaj || 'wallet'), { code: v.hata?.kod }));
  });
  const call = (method, args) => new Promise((ok, no) => {
    const id = ++seq; waiting.set(id, { ok, no });
    setTimeout(() => { if (waiting.delete(id)) no(Object.assign(new Error('timeout'), { code: 'timeout' })); }, 180000);
    window.parent.postMessage({ tur: 'hl-nimiq', islem: 'cagir', id, yontem: method, args }, '*');
  });
  const provider = { listAccounts: () => call('listAccounts', []), sendBasicTransaction: (tx) => call('sendBasicTransaction', [tx]), sendBasicTransactionWithData: (tx) => call('sendBasicTransactionWithData', [tx]) };
  return (wait) => (found ||= new Promise((resolve) => {
    const ask = () => window.parent.postMessage({ tur: 'hl-nimiq', islem: 'sor' }, '*');
    const on = (e) => {
      const v = e.data;
      if (e.source !== window.parent || v?.tur !== 'hl-nimiq' || v.islem !== 'durum') return;
      removeEventListener('message', on); clearInterval(again); clearTimeout(stop);
      if (v.var) { markPay(); setLang(v.dil); }
      resolve(v.var ? provider : null);
    };
    addEventListener('message', on);
    const again = setInterval(ask, 500);
    const stop = setTimeout(() => { removeEventListener('message', on); clearInterval(again); found = null; resolve(null); }, wait);
    ask();
  }));
})();

const wallet = {
  async provider(wait = 2500) {
    if (IN_FRAME) return bridge(Math.max(wait, 12000));
    if (window.nimiq) return window.nimiq;
    const until = Date.now() + wait;
    while (Date.now() < until) { await new Promise((ok) => setTimeout(ok, 50)); if (window.nimiq) return window.nimiq; }
    return null;
  },
  async addresses() {
    const p = await this.provider(); if (!p) return [];
    const list = await p.listAccounts();
    return (Array.isArray(list) ? list : []).map((a) => compact(typeof a === 'string' ? a : a?.address)).filter(isAddr);
  },
  async send(to, value, data) {
    const p = await this.provider(500);
    if (!p) throw Object.assign(new Error('no_wallet'), { code: 'no_wallet' });
    const tx = { recipient: pretty(to), value, fee: 0 };
    return data ? p.sendBasicTransactionWithData({ ...tx, data: clip(data) }) : p.sendBasicTransaction(tx);
  },
};
const walletError = (e) => toast(/reject|denied|cancel|closed/i.test(String(e?.message || e?.code || e)) ? T.rejected : e?.code === 'no_wallet' ? T.openInPay : T.failed);

// Inside the Nimiq Pay frame browser storage throws; the page around the frame keeps our keys ('hl-depo' bridge, hlsite: keys)
const depo = new Map();
const depoReady = !IN_FRAME ? Promise.resolve() : new Promise((done) => {
  const ask = () => window.parent.postMessage({ tur: 'hl-depo', islem: 'hepsi' }, '*');
  const on = (e) => {
    const v = e.data;
    if (e.source !== window.parent || v?.tur !== 'hl-depo' || v.islem !== 'hepsi') return;
    removeEventListener('message', on); clearInterval(again); clearTimeout(stop);
    for (const [k, s] of Object.entries(v.veri || {})) if (k.startsWith('pg_') && !depo.has(k)) depo.set(k, String(s));
    done();
  };
  addEventListener('message', on);
  const again = setInterval(ask, 500);
  const stop = setTimeout(() => { removeEventListener('message', on); clearInterval(again); done(); }, 3000);
  ask();
});
const store = {
  get(k, d) { try { return JSON.parse(depo.get('pg_' + k) ?? localStorage.getItem('pg_' + k)) ?? d; } catch { return d; } },
  set(k, v) {
    const s = JSON.stringify(v); depo.set('pg_' + k, s);
    try { localStorage.setItem('pg_' + k, s); } catch {}
    if (IN_FRAME) window.parent.postMessage({ tur: 'hl-depo', islem: 'yaz', anahtar: 'pg_' + k, deger: s }, '*');
  },
};
function remember(address, name) {
  if (!isAddr(address) || isMine(address)) return;
  const list = store.get('contacts', []).filter((c) => c.address !== compact(address));
  list.unshift({ address: compact(address), name: name || null });
  store.set('contacts', list.slice(0, 12));
  addRecent([{ address, name, t: Date.now() }]);
}
// Recent people: whom you paid and who paid you, newest first. Only address, name and time are kept.
function addRecent(items) {
  const list = recentPeople(20);
  let changed = false;
  for (const { address, name, t } of items) {
    if (!isAddr(address) || isMine(address)) continue;
    const a = compact(address), old = list.find((c) => c.address === a);
    if (!old) { list.push({ address: a, name: name || null, t: t || 0 }); changed = true; }
    else if ((t || 0) > old.t || (name && name !== old.name)) { old.t = Math.max(old.t, t || 0); old.name = name || old.name; changed = true; }
  }
  if (changed) store.set('recent', list.sort((x, y) => y.t - x.t).slice(0, 20));
}
const recentPeople = (max = 6) => store.get('recent', []).filter((c) => c && isAddr(c.address) && !isMine(c.address)).sort((x, y) => (Number(y.t) || 0) - (Number(x.t) || 0)).map((c) => ({ address: compact(c.address), name: typeof c.name === 'string' && /^[a-z0-9.-]{1,64}$/.test(c.name) ? c.name : null, t: Number(c.t) || 0 })).slice(0, max);

const me = { address: null, all: [], name: null, balance: null };
const isMine = (a) => me.all.includes(compact(a));
async function myBalance() {
  const vals = await Promise.all(me.all.map((a) => api('/api/balance/' + a).then((b) => b.value ?? 0).catch(() => null)));
  return vals.some((v) => v != null) ? vals.reduce((x, v) => x + (v || 0), 0) : null;
}
async function myIncoming() {
  const lists = await Promise.all(me.all.map((a) => api('/api/incoming/' + a).catch(() => null)));
  if (lists.every((l) => !l)) return null;
  const seen = new Set();
  return lists.flat().filter((t) => t && !isMine(t.from) && !seen.has(t.hash) && seen.add(t.hash)).sort((a, b) => (a.time || 0) - (b.time || 0));
}
const label = (address, name) => (name ? name + '.nim' : short(address));
const sentEvent = (to, name, value, note) => playEvent('sent', { amount: nim(value), note, title: T.evSent, sub: T.evSentSub(label(to, name)) });
let seenIncoming = null;
async function loadMe() {
  me.all = await wallet.addresses().catch(() => []);
  me.address = me.all[0] || null;
  if (!me.address) return;
  const [names, bals] = await Promise.all([
    Promise.all(me.all.map((a) => api('/api/address/' + a).catch(() => ({})))),
    Promise.all(me.all.map((a) => api('/api/balance/' + a).then((b) => b.value ?? null).catch(() => null))),
  ]);
  const plain = (i) => names[i]?.type !== 'htlc';
  let main = me.all.findIndex((_, i) => plain(i) && names[i]?.name);
  if (main < 0) main = me.all.findIndex((_, i) => plain(i));
  if (main < 0) main = 0;
  me.address = me.all[main];
  me.name = names[main]?.name || names.find((n) => n?.name)?.name || null;
  me.balance = bals.some((v) => v != null) ? bals.reduce((x, v) => x + (v || 0), 0) : null;
}

let timer = null;
function every(ms, fn) { clearInterval(timer); timer = setInterval(fn, ms); }
const app = () => $('#app');
const bar = (html) => { $('#bar').innerHTML = html || ''; };
function screen(html, barHtml) { clearInterval(timer); app().innerHTML = html; bar(barHtml); paintIdenticons(app()); paintIdenticons($('#bar')); window.scrollTo(0, 0); }
const backBtn = (title) => `<button class="back" data-back><b>‹</b>${esc(title)}</button>`;

const ROUTES = {};
function go(view, data = {}) { try { history.pushState({ view, data }, ''); } catch {} render(view, data); }
function render(view, data) { (ROUTES[view] || ROUTES.home)(data || {}); }
addEventListener('popstate', (e) => render(e.state?.view || 'home', e.state?.data));
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-back]')) { if (history.state && history.length > 1) history.back(); else go('home'); }
});

async function share(text, url) {
  try { if (navigator.share) { await navigator.share({ text, url }); return; } } catch { return; }
  copy(url || text);
}
async function copy(s) {
  try { await navigator.clipboard.writeText(s); } catch { const t = document.createElement('textarea'); t.value = s; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
  toast(T.copied);
}

// The registry address is fixed here: a payment or a registry note never goes to an address that only a server answer named.
const REGISTRY = 'NQ38 H97B FAXR KR9J M2ES UPT0 LDA4 RLUE 0YNK';
const regTo = (reg) => { if (LOCAL) return reg.registry; if (compact(reg?.registry) !== compact(REGISTRY)) throw new Error('registry address mismatch'); return REGISTRY; };
const OPEN_URL = 'https://nimpay.app/miniapps/open/pigeon.heylogram.com';
const STORES = [['Google Play', 'https://play.google.com/store/apps/details?id=com.nimiq.pay'], ['App Store', 'https://apps.apple.com/app/nimiq-pay/id6471844738']];
function connectCard() {
  const desk = matchMedia('(pointer: fine)').matches;
  let qr = '';
  if (desk) { const q = qrcode(0, 'M'); q.addData(OPEN_URL); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
  return `<div class="coop connect"><div class="hand" style="font-size:21px">${esc(T.flyHome)}</div>
${desk ? `<div class="qrbox"><div class="qr">${qr}</div><p class="hint">${esc(T.scanQr)}</p></div>` : `<a class="btn main" href="${OPEN_URL}" target="_blank" rel="noopener">${esc(T.openPay)}</a>`}
<div class="stores"><span class="hint">${esc(T.noPay)}</span>${STORES.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>
<button class="link" id="retry">${esc(T.retry)}</button><button class="link" data-go="market">${esc(T.marketT)}</button></div>`;
}

// five stamps share one row: a label that still doesn't fit (a phone set to larger text) shrinks until it does
function fitStamps() {
  document.querySelectorAll('.stamps.bes .stamp').forEach((st) => {
    let f = parseFloat(getComputedStyle(st).fontSize);
    while (st.scrollWidth > st.clientWidth && f > 7) { f -= 0.5; st.style.fontSize = f + 'px'; }
  });
}
ROUTES.home = async () => {
  const contacts = store.get('contacts', []).slice(0, 3);
  const spots = [[6, 66], [36, 80], [66, 70]];
  const perches = contacts.map((c, i) => `<button class="perch" data-c="${i}" style="left:calc(${spots[i][0]}% - 10px);top:${spots[i][1] - 40}px"><div class="g">${perched()}</div><span class="ring">${idn(c.address, 16)}${esc(c.name || short(c.address).slice(0, 9))}</span></button>`).join('');
  const nameHtml = me.name ? `${esc(me.name)}<em>.nim</em>` : esc(T.noRing);
  const body = me.address ? `<div class="coop"><div class="me">${idn(me.address, 46)}<div style="min-width:0"><b class="name">${nameHtml}</b><small>${esc(short(me.address))}</small></div></div>
<div class="balance"><b>${me.balance == null ? '…' : nim(me.balance, 2)}</b><span>NIM</span></div>
<div class="stamps${me.name ? (me.name.includes('.') ? ' bes' : ' bes alti') : ''}"><button class="stamp hot" data-go="send">${ICON('<path d="M5 12h12M12 6l6 6-6 6"/>')}${esc(T.send)}</button><button class="stamp" data-go="request">${ICON('<path d="M19 12H7M12 6l-6 6 6 6"/>')}${esc(T.request)}</button><button class="stamp" data-go="split">${ICON('<circle cx="12" cy="12" r="8"/><path d="M12 4v16M12 12l6 5"/>')}${esc(T.split)}</button><button class="stamp" data-go="name">${ICON('<ellipse cx="12" cy="12" rx="8" ry="4.5"/><ellipse cx="12" cy="12" rx="4" ry="2"/>')}${esc(T.ring)}</button>${me.name && !me.name.includes('.') ? `<a class="stamp" href="${HIVE_SITE}/#n=${encodeURIComponent(me.name)}" target="_blank" rel="noopener">${ICON('<path d="M12 3l7.5 4.3v9.4L12 21l-7.5-4.3V7.3z"/>')}${esc(T.hiveTile)}</a>` : ''}${me.name ? `<button class="stamp sell" id="sellst" data-go="sell">${ICON(saleTag)}<span>${esc(T.sellTile)}</span></button>` : ''}</div>
${me.name && !me.name.includes('.') ? `<div id="hivebox">${hiveCard(me.name)}</div>` : ''}
<div id="takebox"></div><div class="letters" id="letters"><p class="hint">${esc(T.letters)}…</p></div><button class="link mklink" data-go="market">${esc(T.marketT)}</button></div>`
    : connectCard();
  screen(`<div class="brand">${logo()}${esc(T.app)}</div><div class="wire"><svg class="w" viewBox="0 0 410 60" preserveAspectRatio="none"><path d="M0 18 Q205 52 410 18" fill="none" stroke="var(--wire)" stroke-width="2"/></svg>${perches}</div>${body}`);
  fitStamps();
  if (me.name && !me.name.includes('.')) hiveCell(me.name).then((cell) => { const box = $('#hivebox'); if (box && cell !== undefined) box.innerHTML = hiveCard(me.name, cell); });
  app().querySelectorAll('[data-go]').forEach((b) => b.onclick = () => go(b.dataset.go));
  app().querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { const c = contacts[b.dataset.c]; go('send', { to: c.name ? c.name + '.nim' : pretty(c.address) }); });
  if (me.address) myTransfers().then((tr) => { const box = $('#takebox'); if (!box || !tr.incoming.length) return;
    box.innerHTML = `<button class="hivecard takecard" id="takego"><span class="hx"></span><span><b>${esc(T.takeBanner(tr.incoming[0].name + '.nim'))}</b><small>${esc(T.takeBannerS)}</small></span><span class="ar">${ARROW()}</span></button>`;
    $('#takego').onclick = () => go('take'); });
  if (me.name) salesNow().then((xs) => { const st = $('#sellst'); if (st && xs.some((x) => isMine(x.address))) { st.classList.add('on'); st.querySelector('span').textContent = T.sellTileOn; fitStamps(); } });
  const retry = $('#retry'); if (retry) retry.onclick = async () => { retry.disabled = true; await loadMe(); render('home'); };
  if (!me.address) return;
  const refresh = async () => {
    const [b, inc] = await Promise.all([myBalance(), myIncoming()]);
    if (b != null) { me.balance = b; const el = $('.balance b'); if (el) el.textContent = nim(b, 2); }
    if (inc) addRecent(inc.map((t) => ({ address: t.from, name: t.fromName, t: t.time })));
    const box = $('#letters'); if (!box || !inc) return;
    const list = inc.slice(-6).reverse();
    const fresh = seenIncoming ? inc.filter((t) => !seenIncoming.has(t.hash)) : [];
    seenIncoming = new Set(inc.map((t) => t.hash));
    const last = fresh.at(-1);
    if (last) playEvent('received', { value: last.value, format: (v) => nim(Math.round(v), 2), note: last.note.replace(/^ode:[0-9a-f]{8}\s*/, ''), title: T.evGot, sub: T.evGotSub(label(last.from, last.fromName)) });
    box.innerHTML = list.length ? list.map((t) => `<div class="lt">${idn(t.from, 28)}<span><b>${esc(t.fromName ? t.fromName + '.nim' : short(t.from))}</b>${t.note ? ' · ' + esc(t.note.replace(/^ode:[0-9a-f]{8}\s*/, '')) : ''}</span><b class="in">+${nim(t.value)}</b></div>`).join('') : `<p class="hint">${esc(T.noLetters)}</p>`;
    paintIdenticons(box);
  };
  refresh(); every(15000, refresh);
};

async function resolveWho(raw) {
  const v = raw.trim();
  if (!v) return null;
  if (isAddr(v)) {
    const r = await api('/api/address/' + compact(v)).catch(() => ({}));
    const address = r.type === 'htlc' && r.creator ? compact(r.creator) : compact(v);
    return { address, name: r.name || null, plain: !r.name, moved: address !== compact(v) };
  }
  const name = v.toLowerCase().replace(/\.nim$/, '');
  const r = await api('/api/name/' + encodeURIComponent(name)).catch(() => ({}));
  return r.address ? { address: compact(r.address), name, handed: Number(r.moved?.time) || 0 } : { missing: true, name };
}

// Look-alike rings: letters that read the same on a small screen are folded first (rn→m, vv→w, 0→o, 1 and i→l),
// then any other registered name one letter away is shown next to it. A warning only; payment stays open.
let allNames = null;
const namesOnce = () => (allNames ||= api('/api/names').then((xs) => (Array.isArray(xs) ? xs : []).filter((x) => x?.name && isAddr(x.address))).catch(() => { allNames = null; return []; }));
const fold = (s) => s.replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/0/g, 'o').replace(/[1i]/g, 'l');
const oneOff = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
};
async function lookAlike(name, address) {
  if (!name || name.includes('.') || fold(name).length < 3) return null;
  const f = fold(name);
  const others = (await namesOnce()).filter((x) => x.name !== name && compact(x.address) !== compact(address));
  return others.find((x) => fold(x.name) === f) || others.find((x) => oneOff(fold(x.name), f)) || null;
}

ROUTES.send = (d) => {
  let who = null, amount = toLuna(d.amount) || 0;
  const recent = recentPeople();
  screen(`${backBtn(T.write)}
<div class="envelope"><div class="pst" id="pst"></div><div class="to">${esc(T.to)}</div><input class="who" id="who" placeholder="${esc(T.toHint)}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(d.to || '')}"><div class="addr" id="addr"></div><span id="check"></span></div>
<div class="alike" id="alike" hidden></div>
${recent.length ? `<div class="recent"><small>${esc(T.recent)}</small><div>${recent.map((c, i) => `<button data-r="${i}">${idn(c.address, 22)}<span>${esc(c.name ? c.name + '.nim' : short(c.address))}</span></button>`).join('')}</div></div>` : ''}
<p class="hint">${esc(T.stampHint)}</p>
<div class="sheet"><div class="amount"><input id="amt" inputmode="decimal" placeholder="0" value="${amount ? esc(nim(amount)) : ''}"><span>NIM</span></div>
<div class="quick">${[5, 10, 25, 50].map((v) => `<button data-q="${v}">${v}</button>`).join('')}</div>
<input class="note" id="note" maxlength="64" placeholder="${esc(T.notePh)}" value="${esc(d.note || '')}"><small>${esc(T.noteHint)}</small></div>`,
  `<button class="btn main" id="go" disabled>${esc(T.seal)}</button>`);
  const upd = () => {
    amount = toLuna($('#amt').value);
    app().querySelectorAll('[data-q]').forEach((b) => b.classList.toggle('on', toLuna(b.dataset.q) === amount));
    const b = $('#go'); b.disabled = !(who?.address && amount);
    b.textContent = amount ? `${T.seal} · ${nim(amount)} NIM` : T.seal;
  };
  let seq = 0, deb;
  const look = () => {
    clearTimeout(deb);
    deb = setTimeout(async () => {
      const my = ++seq; const v = $('#who').value;
      $('#who').classList.toggle('long', /^NQ/i.test(v.trim()));
      who = null; upd(); $('#alike').hidden = true;
      const r = await resolveWho(v);
      if (my !== seq) return;
      who = r;
      $('#pst').innerHTML = r?.address ? idn(r.address, 52) : '';
      $('#addr').textContent = r?.address ? short(r.address) : '';
      $('#check').innerHTML = (r?.moved ? `<span class="ok warn">${esc(T.moved)}</span> ` : '') + (r?.handed && Date.now() - r.handed < 14 * 864e5 ? `<span class="ok warn">${esc(T.handed(Math.floor((Date.now() - r.handed) / 864e5)))}</span> ` : '') + (!r ? '' : r.missing ? `<span class="ok warn">${esc(T.noName)}</span>` : r.plain ? `<span class="ok warn">${esc(T.plain)}</span>` : `<span class="ok">${CHECK}${esc(T.ringOk)}</span>`);
      paintIdenticons(app()); upd();
      if (r?.name && !r.missing) profileOf(r.name).then((pr) => { if (my === seq && pr) $('#check').insertAdjacentHTML('beforeend', profileHtml(pr)); });
      const al = $('#alike'); al.innerHTML = '';
      const other = r?.address && r.name && !isAddr(v) ? await lookAlike(r.name, r.address) : null;
      if (my !== seq || !other) return;
      al.innerHTML = `<div class="two2"><span>${idn(r.address, 30)}<b>${esc(r.name)}.nim</b></span><span>${idn(other.address, 30)}<b>${esc(other.name)}.nim</b></span></div><small>${esc(T.alike(other.name))}</small>`;
      al.hidden = false; paintIdenticons(al);
    }, 300);
  };
  $('#who').oninput = look; $('#amt').oninput = upd;
  app().querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { const c = recent[b.dataset.r]; $('#who').value = c.name ? c.name + '.nim' : pretty(c.address); look(); });
  app().querySelectorAll('[data-q]').forEach((b) => b.onclick = () => { $('#amt').value = b.dataset.q; upd(); });
  $('#note').oninput = (e) => { if (bytes(e.target.value) > 64) { e.target.value = clip(e.target.value); toast(T.tooLong); } };
  if (d.to) look();
  upd();
  $('#go').onclick = async () => {
    const b = $('#go'); b.disabled = true; b.textContent = T.sending;
    const note = $('#note').value.trim();
    try {
      const hash = await wallet.send(who.address, amount, note);
      remember(who.address, who.name);
      await sentEvent(who.address, who.name, amount, note);
      go('receipt', { to: who.address, name: who.name, value: amount, note, hash: String(hash || ''), t: Date.now() });
    } catch (e) { walletError(e); upd(); }
  };
};

ROUTES.receipt = (d) => {
  screen(`<div class="flight"><svg class="trail" viewBox="0 0 354 300" preserveAspectRatio="none"><path d="M40 270 C 120 230, 110 120, 260 70" fill="none" stroke="var(--muted)" stroke-width="2.4" stroke-dasharray="2 9" stroke-linecap="round"/></svg>
${me.address ? `<div class="me">${idn(me.address, 50)}</div>` : ''}<div class="bird">${flying()}</div><div class="pm">${postmark(T.delivered, dateParts(d.t), green())}</div></div>
<div class="slip"><div class="top">${idn(d.to, 34)}<b>${esc(d.name ? d.name + '.nim' : short(d.to))}</b><strong>${nim(d.value)} NIM</strong></div>
<dl>${d.note ? `<dt>${esc(T.note)}</dt><dd class="hand">${esc(d.note.replace(/^ode:[0-9a-f]{8}\s*/, ''))}</dd>` : ''}<dt>${esc(T.fee)}</dt><dd>0 NIM</dd>${d.hash ? `<dt>${esc(T.tx)}</dt><dd class="mono" style="font-size:12px">${isHash(d.hash) ? txLink(d.hash) : esc(d.hash.slice(0, 4) + ' ' + d.hash.slice(4, 8) + ' … ' + d.hash.slice(-4))}</dd>` : ''}</dl></div>`,
  `<button class="btn" id="sh">${esc(T.share)}</button><button class="btn main" id="ok">${esc(T.done)}</button>`);
  $('#sh').onclick = () => share(`${nim(d.value)} NIM → ${d.name ? d.name + '.nim' : pretty(d.to)}${d.hash ? '\n' + (isHash(d.hash) ? txUrl(d.hash) : d.hash) : ''}`);
  $('#ok').onclick = () => { loadMe(); go('home'); };
};

ROUTES.request = () => {
  if (!me.address) return go('home');
  screen(`${backBtn(T.tie)}<div class="tied"><div class="g">${perched()}</div><div class="tag"><b id="tb">0 <span>NIM</span></b><div class="hand" id="tn">&nbsp;</div></div></div>
<div class="form"><label>${esc(T.amount)}</label><input class="big" id="amt" inputmode="decimal" placeholder="0"><label>${esc(T.what)}</label><input id="note" maxlength="50" placeholder="${esc(T.notePh)}"></div>
<p class="hint">${esc(T.reqHint)}</p>`, `<button class="btn main" id="go" disabled>${esc(T.create)}</button>`);
  const upd = () => { const v = toLuna($('#amt').value); $('#tb').innerHTML = `${nim(v)} <span>NIM</span>`; $('#tn').textContent = $('#note').value || ' '; $('#go').disabled = !v; };
  $('#amt').oninput = upd; $('#note').oninput = upd;
  $('#go').onclick = async () => {
    $('#go').disabled = true;
    try { const r = await api('/api/request', { to: me.address, value: toLuna($('#amt').value), note: $('#note').value.trim(), as: me.name }); go('req', { id: r.id }); }
    catch { toast(T.failed); upd(); }
  };
};

const reqLink = (id) => `${SITE}/#r=${id}`;
const statusPill = (s) => `<span class="pill ${s === 'paid' ? 'done' : ''}">${esc(s === 'paid' ? T.paid : s === 'partial' ? T.partial : T.waiting)}</span>`;

ROUTES.req = async (d) => {
  let r;
  try { r = await api('/api/request/' + d.id); } catch { return screen(`${backBtn(T.notFound)}`); }
  if (r.as && compact(r.asAddress) !== compact(r.to)) return ROUTES.fake(r);
  if (me.address && isMine(r.to)) return ownRequest(r);
  return incoming(r);
};

function ownRequest(r) {
  const link = reqLink(r.id);
  const lastPayer = r.payments.at(-1);
  screen(`${backBtn(T.tie)}<div class="tied"><div class="g">${r.status === 'paid' ? '' : perched()}</div><div class="tag"><b>${nim(r.value)} <span>NIM</span></b><div class="hand">${esc(r.note || ' ')}</div><code>${esc(link.replace(/^https?:\/\//, ''))}</code></div></div>
${r.payments.length ? paidSlip(r) : `<p class="hint">${esc(T.reqHint)}</p>`}
<div class="window" id="win"><div class="frame"><div class="g">${r.status === 'paid' ? flying() : perched()}</div></div><div style="min-width:0"><b>${lastPayer ? esc(lastPayer.fromName ? lastPayer.fromName + '.nim' : short(lastPayer.from)) : ' '}</b><small>${esc(r.status === 'paid' ? T.back : T.atWindow)} · ${nim(r.paid)}/${nim(r.value)} NIM</small></div>${statusPill(r.status)}</div>`,
  `<button class="btn" id="cp">${esc(T.copy)}</button><button class="btn main" id="sh">${esc(T.share)}</button>`);
  $('#cp').onclick = () => copy(link);
  $('#sh').onclick = () => share(`${r.note ? r.note + ' · ' : ''}${nim(r.value)} NIM`, link);
  if (r.status !== 'paid') every(5000, async () => { const n = await api('/api/request/' + r.id).catch(() => null); if (n && n.paid !== r.paid) { clearInterval(timer); const p = n.payments.at(-1); await playEvent('paid', { amount: nim(n.value), note: n.note, word: T.paidWord, title: T.evPaid, sub: T.evPaidSub(label(p.from, p.fromName)) }); ownRequest(n); } });
}

function incoming(r) {
  const from = r.toName ? r.toName + '.nim' : short(r.to);
  const left = Math.max(0, r.value - r.paid);
  const ring = r.toName ? `<span class="ok">${CHECK}${esc(T.ringIs(r.toName + '.nim'))}</span>` : `<span class="ok warn">${esc(T.noRingWarn)}</span>`;
  screen(`<div class="sill"><div class="frame"></div><div class="board"></div><div class="g">${flying()}</div></div>
<div class="open"><div class="from">${idn(r.to, 26)}<b>${esc(from)}</b> ${esc(T.sentYou)}</div><div id="fromProf"></div>${r.note ? `<div class="hand">${esc(r.note)}</div>` : ''}<b class="t">${nim(left || r.value)} NIM</b>${ring}
${r.status === 'paid' ? `<span class="ok">${CHECK}${esc(T.alreadyPaid)}</span>` : ''}<small class="hint mono">${esc(short(r.to))}</small></div>${r.payments.length ? paidSlip(r) : ''}`,
  r.status === 'paid' ? `<button class="btn main" id="no">${esc(T.done)}</button>` : `<button class="btn" id="no">${esc(T.notNow)}</button><button class="btn main" id="pay">${nim(left)} NIM ${esc(T.pay)}</button>`);
  $('#no').onclick = () => go('home');
  if (r.toName) profileOf(r.toName).then((pr) => { const el = $('#fromProf'); if (el && pr) el.innerHTML = profileHtml(pr); });
  const pay = $('#pay');
  if (pay) pay.onclick = async () => {
    pay.disabled = true; pay.textContent = T.sending;
    try {
      const hash = await wallet.send(r.to, left, r.memo);
      remember(r.to, r.toName);
      await sentEvent(r.to, r.toName, left, r.note);
      go('receipt', { to: r.to, name: r.toName, value: left, note: r.note, hash: String(hash || ''), t: Date.now() });
    } catch (e) { walletError(e); pay.disabled = false; pay.textContent = `${nim(left)} NIM ${T.pay}`; }
  };
}

ROUTES.fake = (r) => {
  const claimed = r.as + '.nim';
  screen(`<div class="fake"><h2>${esc(T.fakeT(r.as))}</h2><p>${T.fakeP(esc(claimed))}</p>
<div class="two"><div><div class="g">${perched()}</div><small>${esc(T.should)}</small><b>${esc(claimed)}</b><br>${r.asAddress ? `<span class="ring">${idn(r.asAddress, 16)}${esc(short(r.asAddress))}</span>` : ''}</div>
<div><div class="g">${perched()}</div><small>${esc(T.arrived)}</small><b>${esc(T.noMatch)}</b><br><span class="ring bad">${idn(r.to, 16)}${esc(short(r.to))}</span></div></div>
<span class="cross">${esc(T.blocked)}</span></div><p class="hint" style="text-align:center">${esc(T.fakeHint)}</p>`,
  `<button class="btn" id="bk">${esc(T.goBack)}</button>`);
  $('#bk').onclick = () => go('home');
};

ROUTES.split = () => {
  if (!me.address) return go('home');
  const people = [];
  screen(`${backBtn(T.splitT)}<div class="form"><label>${esc(T.amount)}</label><input class="big" id="amt" inputmode="decimal" placeholder="0"><label>${esc(T.what)}</label><input id="note" maxlength="40" placeholder="${esc(T.notePh)}">
<label>${esc(T.people)}</label><div class="people" id="pp"></div><div style="display:flex;gap:8px"><input id="who" placeholder="${esc(T.addPerson)}" autocapitalize="off" spellcheck="false"><button class="btn" style="flex:none;min-height:40px" id="add">${esc(T.add)}</button></div>
<label class="chk"><input type="checkbox" id="mein" checked style="width:auto">${esc(T.includeMe)}</label></div>
<p class="hint" id="calc">&nbsp;</p>`, `<button class="btn main" id="go" disabled>${esc(T.splitIt)}</button>`);
  const upd = () => {
    $('#pp').innerHTML = people.map((p, i) => `<span>${esc(p)}<button data-x="${i}">×</button></span>`).join('');
    $('#pp').querySelectorAll('[data-x]').forEach((b) => b.onclick = () => { people.splice(b.dataset.x, 1); upd(); });
    const v = toLuna($('#amt').value), n = people.length + ($('#mein').checked ? 1 : 0);
    const each = n ? Math.floor(v / n) : 0;
    $('#calc').textContent = people.length && v ? T.stampsOf(people.length, nim(each), 0) : ' ';
    $('#go').disabled = !(v && people.length && each);
  };
  const add = () => { const v = $('#who').value.trim().slice(0, 40); if (v && people.length < 20) { people.push(v); $('#who').value = ''; upd(); } };
  $('#add').onclick = add; $('#who').onkeydown = (e) => { if (e.key === 'Enter') add(); };
  $('#amt').oninput = upd; $('#mein').onchange = upd;
  $('#go').onclick = async () => {
    $('#go').disabled = true;
    try { const s = await api('/api/split', { to: me.address, value: toLuna($('#amt').value), people, includeMe: $('#mein').checked, note: $('#note').value.trim() }); go('splitv', { id: s.id }); }
    catch { toast(T.failed); upd(); }
  };
};

const personAddr = new Map();
async function personAddress(p) {
  const name = p.toLowerCase().replace(/\.nim$/, '');
  if (!/^[a-z0-9-]{1,32}$/.test(name)) return null;
  if (!personAddr.has(name)) personAddr.set(name, api('/api/name/' + name).then((r) => r.address || null).catch(() => null));
  return personAddr.get(name);
}

ROUTES.splitv = async (d) => {
  let s;
  try { s = await api('/api/split/' + d.id); } catch { return screen(`${backBtn(T.notFound)}`); }
  const mine = me.address && isMine(s.to);
  const draw = async (s) => {
    const stamped = s.parts.filter((p) => p.status === 'paid').length;
    const addrs = await Promise.all(s.parts.map((p) => personAddress(p.person)));
    screen(`${backBtn(T.splitT)}<div class="splitL"><div class="hand">${esc(s.note || ' ')}</div><div class="total"><b>${nim(s.total)}</b><span>NIM</span></div><p class="hint">${esc(T.stampsOf(s.parts.length, nim(s.share), stamped))}</p><div class="torn"></div></div>
<div class="parts">${s.parts.map((p, i) => `<button class="part" data-i="${i}">${addrs[i] ? idn(addrs[i], 48) : `<span class="blank">${esc(p.person.slice(0, 1).toUpperCase())}</span>`}<b>${esc(p.person)}</b><small>${nim(p.value)} NIM</small>${p.status === 'paid' ? `<div class="pmk">${postmark(T.paidMark, [T.paid.toUpperCase()], green())}</div>` : mine ? `<span class="nudge">${esc(T.nudge)}</span>` : ''}</button>`).join('')}</div>
<p class="hint">${esc(T.splitHint)}</p>`, mine ? `<button class="btn main" id="sh">${esc(T.share)}</button>` : '');
    app().querySelectorAll('[data-i]').forEach((b) => b.onclick = () => {
      const p = s.parts[b.dataset.i];
      if (mine) share(`${s.note ? s.note + ' · ' : ''}${nim(p.value)} NIM`, reqLink(p.id));
      else if (p.status !== 'paid') go('req', { id: p.id });
    });
    const sh = $('#sh'); if (sh) sh.onclick = () => share(s.note || T.splitT, `${SITE}/#s=${s.id}`);
    if (stamped < s.parts.length) every(6000, async () => { const n = await api('/api/split/' + s.id).catch(() => null); const k = n ? n.parts.filter((p) => p.status === 'paid').length : stamped;
      if (k === stamped) return;
      clearInterval(timer);
      const ad = await Promise.all(n.parts.map((p) => personAddress(p.person)));
      const waiting = n.parts.find((p) => p.status !== 'paid');
      await playEvent('split', { amount: nim(n.total), note: n.note, word: T.paidWord, paint: paintIdenticons, title: T.evSplit(k, n.parts.length), sub: waiting ? T.evSplitWait(waiting.person) : T.evSplitAll,
        parts: n.parts.map((p, i) => ({ label: p.person, amount: nim(p.value), paid: p.status === 'paid', icon: ad[i] ? idn(ad[i], 50) : '' })) });
      draw(n); });
  };
  draw(s);
};

ROUTES.name = async () => {
  if (!me.address) return go('home');
  const reg = await api('/api/registry').catch(() => ({ open: false }));
  let state = null;
  screen(`${backBtn(T.ringT)}<div class="ringstage" id="br"></div>
<div class="namebox"><input id="nm" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="32" placeholder="${esc(T.subPh)}"><em>.nim</em></div><span id="st"></span>
<div class="recipe" id="rc"></div><p class="hint">${esc(reg.open ? T.ringHint : T.closed)}</p>
<details class="gift" hidden><summary>${esc(T.giftQ)}</summary><div class="namebox"><input id="hk" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="24" placeholder="${esc(T.giftPh)}"></div><span id="hkSt"></span></details>
<details class="gift pick" id="pick" hidden><summary>${esc(T.pickQ)}</summary><div id="pickList"></div><p class="hint">${esc(T.pickHint)}</p></details>
${me.name && !me.name.includes('.') ? `<details class="gift sub"><summary>${esc(T.subQ(me.name))}</summary><div class="namebox"><input id="sb" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="22" placeholder="${esc(T.subPh)}"><em>.${esc(me.name)}.nim</em></div><div class="namebox"><input id="sbTo" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="${esc(T.subTo)}"></div><span id="sbSt"></span><button class="btn" id="sbGo" disabled>${esc(T.subGive('…'))}</button><p class="hint" id="sbList"></p><button class="btn" id="sbOpen" disabled>…</button><p class="hint">${esc(T.subOpenHint)}</p></details>` : ''}`,
  `<button class="btn main" id="go" disabled>${esc(reg.open ? T.engrave : T.closed)}</button>`);
  const recipe = (name, price, code) => { $('#rc').innerHTML = `<div><span>${esc(T.price)}</span><b>${code ? esc(T.giftFree) : price ? nim(price) + ' NIM' : '—'}</b></div><div><span>${esc(T.forever)}</span><b>${esc(T.foreverV)}</b></div><div><span>${esc(T.how)}</span><b>${esc(T.howV)} <code>nim:${esc(name || '…')}${code ? ':' + esc(code) : ''}</code></b></div><div><span>${esc(T.rule)}</span><b>${esc(T.ruleV)}</b></div>`; };
  recipe('', 0);
  const face = await identicon(me.address).catch(() => '');
  const showRing = (name, info, animate) => {
    const r = ring({ name: name || T.subPh, identicon: face, serial: info?.index || null, year: info?.since ? new Date(info.since).getFullYear() : new Date().getFullYear() });
    const box = $('#br'); if (!box) return Promise.resolve();
    box.innerHTML = r.svg; box.classList.toggle('empty', !name);
    return animate ? r.play(box) : (r.still(box), Promise.resolve());
  };
  const mine = me.name ? await api('/api/name/' + me.name).catch(() => null) : null;
  showRing(me.name, mine, false);
  $('#br').onclick = () => { if (me.name && !$('#nm').value) showRing(me.name, mine, true); };
  let seq = 0, deb;
  $('#nm').oninput = () => {
    const v = $('#nm').value.toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (v !== $('#nm').value) $('#nm').value = v;
    showRing(v || me.name, null, false);
    state = null; $('#go').disabled = true; recipe(v, 0); $('#st').innerHTML = '';
    clearTimeout(deb);
    if (!v) return;
    deb = setTimeout(async () => {
      const my = ++seq;
      const r = await api('/api/name/' + v).catch(() => null);
      if (my !== seq || !r) return;
      state = r;
      $('#st').innerHTML = r.invalid ? `<span class="ok warn">${esc(T.invalid)}</span>` : r.reserved ? `<span class="ok warn">${esc(T.reserved)}</span>` : r.address ? `<span class="ok warn">${esc(T.taken(isMine(r.address) ? T.mine : short(r.address)))}</span>` : `<span class="ok">${CHECK}${esc(T.free)}</span>`;
      recipe(v, r.price || 0);
      $('#go').disabled = !(reg.open && r.free);
      if (r.free) goLabel();
    }, 300);
  };
  // display name: an owner of two or more names picks the one that shows: 1 luna to the registry + "ana:<name>" (only the owner's transaction counts)
  const pickDraw = (d) => {
    const xs = d?.names || [];
    if (xs.length < 2 || !$('#pick')) return;
    $('#pick').hidden = false;
    $('#pickList').innerHTML = xs.map((n) => `<div class="pickrow"><span><b>${esc(n)}</b><small>.nim</small></span>${n === d.name ? `<span class="ok">${CHECK}${esc(T.pickNow)}</span>` : `<button class="btn" data-pick="${esc(n)}">${esc(T.pickSet)}</button>`}</div>`).join('');
    document.querySelectorAll('#pickList [data-pick]').forEach((b) => { b.onclick = async () => {
      const n = b.dataset.pick;
      document.querySelectorAll('#pickList [data-pick]').forEach((x) => { x.disabled = true; });
      try { await wallet.send(regTo(reg), 1, 'ana:' + n); } catch (e) { walletError(e); pickDraw(d); return; }
      toast(T.pickSent);
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        if (!$('#pick')) return;
        const x = await api('/api/address/' + me.address).catch(() => null);
        if (x?.name === n) { me.name = n; toast(T.pickDone(n + '.nim')); return ROUTES.name(); }
      }
      pickDraw(d);
    }; });
  };
  api('/api/address/' + me.address).then(pickDraw).catch(() => {});
  // sub-ring: a name owner gives a name under their own → 1 luna to the registry + "alt:<sub>.<name>:<address>" (only the owner's transaction counts)
  if ($('#sb')) {
    const parent = me.name;
    const listSubs = () => api('/api/subs/' + parent).then((xs) => { $('#sbList').innerHTML = `${esc(T.subList)}: ${xs.length ? xs.map((x) => `<b>${esc(x.name.split('.')[0])}</b><small>.${esc(parent)}</small>`).join(', ') : esc(T.subNone)}`; }).catch(() => {});
    listSubs();
    let sbState = null, sbSeq = 0, sbDeb;
    const sbCheck = () => {
      const v = $('#sb').value.toLowerCase().replace(/[^a-z0-9-]/g, ''); if (v !== $('#sb').value) $('#sb').value = v;
      const to = $('#sbTo').value.trim();
      sbState = null; $('#sbGo').disabled = true; $('#sbSt').innerHTML = ''; $('#sbGo').textContent = T.subGive(v ? `${v}.${parent}.nim` : '…');
      clearTimeout(sbDeb); if (!v) return;
      if (v.length + parent.length > 22) { $('#sbSt').innerHTML = `<span class="ok warn">${esc(T.subLong)}</span>`; return; }
      sbDeb = setTimeout(async () => {
        const my = ++sbSeq;
        const [r, addr] = await Promise.all([
          api('/api/name/' + v + '.' + parent).catch(() => null),
          !to ? Promise.resolve(me.address) : isAddr(to) ? Promise.resolve(compact(to)) : api('/api/name/' + to.toLowerCase().replace(/\.nim$/, '')).then((x) => x?.address || null).catch(() => null),
        ]);
        if (my !== sbSeq) return;
        if (r?.address) { $('#sbSt').innerHTML = `<span class="ok warn">${esc(T.subTaken)}</span>`; return; }
        if (!addr) { $('#sbSt').innerHTML = `<span class="ok warn">${esc(T.subBadTo)}</span>`; return; }
        sbState = { name: v + '.' + parent, to: compact(addr) };
        $('#sbSt').innerHTML = `<span class="ok">${CHECK}${esc(v)}<small>.${esc(parent)}.nim</small> → ${esc(short(addr))}</span>`;
        $('#sbGo').disabled = false;
      }, 300);
    };
    $('#sb').oninput = sbCheck; $('#sbTo').oninput = sbCheck;
    // open sub-rings: 1 luna to the registry + "altac:<name>" / "altkapa:<name>" (only the owner's transaction counts)
    let acik = null;
    const openShow = () => api('/api/name/' + parent).then((x) => { acik = !!x?.subsOpen; $('#sbOpen').textContent = acik ? T.subOpenOn : T.subOpenOff; $('#sbOpen').disabled = false; }).catch(() => {});
    openShow();
    $('#sbOpen').onclick = async () => {
      if (acik === null) return;
      $('#sbOpen').disabled = true;
      try { await wallet.send(regTo(reg), 1, (acik ? 'altkapa:' : 'altac:') + parent); toast(T.subOpenSent); setTimeout(openShow, 8000); }
      catch (e) { walletError(e); $('#sbOpen').disabled = false; }
    };
    $('#sbGo').onclick = async () => {
      if (!sbState) return;
      const note = `alt:${sbState.name}:${sbState.to}`;
      if (new TextEncoder().encode(note).length > 64) { toast(T.subLong); return; }
      $('#sbGo').disabled = true;
      try { await wallet.send(regTo(reg), 1, note); toast(T.subDone(sbState.name + '.nim')); setTimeout(listSubs, 8000); }
      catch (e) { walletError(e); $('#sbGo').disabled = false; }
    };
  }
  // the gift box shows only while a campaign is open (no code is asked otherwise)
  api('/api/gift').then((g) => { const d = $('details.gift'); if (d && g?.open) d.hidden = false; }).catch(() => {});
  // gift code: free registration while a campaign is open, has slots and the name has 5+ letters (1 luna + note "nim:name:CODE")
  let gift = null, gseq = 0, gdeb;
  const giftOn = () => !!(gift?.valid && state?.free && state.name.length >= (gift.minLength || 5));
  const goLabel = () => { if (state?.free) $('#go').textContent = giftOn() ? `${T.engrave} · ${T.giftFree}` : `${T.engrave} · ${nim(state.price)} NIM`; };
  const giftShow = () => {
    const code = $('#hk').value.trim();
    $('#hkSt').innerHTML = !code || !gift ? '' : !gift.valid ? `<span class="ok warn">${esc(T.giftBad)}</span>` : state?.name && state.name.length < (gift.minLength || 5) ? `<span class="ok warn">${esc(T.giftShort)}</span>` : `<span class="ok">${CHECK}${esc(T.giftOk(gift.left))}</span>`;
    goLabel();
    if (state?.free) recipe(state.name, state.price, giftOn() ? $('#hk').value.trim() : null);
  };
  $('#hk').oninput = () => {
    const v = $('#hk').value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (v !== $('#hk').value) $('#hk').value = v;
    gift = null; giftShow(); clearTimeout(gdeb);
    if (v.length < 4) return;
    gdeb = setTimeout(async () => { const my = ++gseq; const g = await api('/api/gift/' + v).catch(() => null); if (my === gseq) { gift = g; giftShow(); } }, 300);
  };
  const nmInput = $('#nm').oninput;
  $('#nm').oninput = () => { nmInput(); setTimeout(giftShow, 350); };
  $('#go').onclick = async () => {
    const name = state?.name; if (!name || !state.free) return;
    const b = $('#go'); b.disabled = true; b.textContent = T.sending;
    const code = giftOn() ? $('#hk').value.trim() : null;
    try { await wallet.send(regTo(reg), code ? 1 : state.price, code ? `nim:${name}:${code}` : 'nim:' + name); }
    catch (e) { walletError(e); b.disabled = false; goLabel(); return; }
    b.textContent = T.engraving;
    const until = Date.now() + 120000;
    every(3000, async () => {
      const r = await api('/api/name/' + name).catch(() => null);
      if (r?.address && isMine(r.address)) {
        clearInterval(timer);
        if (!me.name) me.name = name;
        $('#st').innerHTML = '';
        // right after the ring: a welcome card that leads to the cell in Hive, plus the SDK for builders
        showRing(name, r, true).then(() => { $('#st').innerHTML = `<span class="ok">${CHECK}${esc(T.yours)}</span>${name.includes('.') ? '' : `<div class="welcome">${FREE() ? `<span class="wbadge">${esc(T.freeB)}</span>` : ''}<a class="wmain" href="${HIVE_SITE}/#n=${encodeURIComponent(name)}" target="_blank" rel="noopener"><span class="hx"></span><span class="wtx"><b>${esc(T.siteAddT)}</b><small>${esc(T.siteAddS)}</small></span><span class="ar">${ICON('<path d="M9 6l6 6-6 6"/>')}</span></a><a class="wsdk" href="${SDK_URL}" target="_blank" rel="noopener">${ICON('<path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/>')}${esc(T.sdkL)}</a></div>`}`; });
        b.textContent = T.done; b.disabled = false; b.onclick = () => go('home');
      } else if (r?.address || Date.now() > until) { clearInterval(timer); toast(r?.address ? T.taken(short(r.address)) : T.failed); b.textContent = T.done; b.disabled = false; b.onclick = () => go('home'); }
    });
  };
};

// ---- names for sale ----
// An owner puts a price tag on a name they hold: 1 luna to the registry + "sat:<name>:<price>" (whole NIM); "satma:<name>" takes it down.
// Only the owner's own transaction counts, and only from a plain wallet (rules.mjs). The tag moves no name and no money; it ends by itself after saleDays.
const daysLeft = (until) => Math.max(1, Math.ceil((Number(until) - Date.now()) / 864e5));
const salesNow = () => api('/api/sales').then((xs) => (Array.isArray(xs) ? xs : [])).catch(() => []);
const saleTag = `<path d="M20.2 13.2l-7 7a2 2 0 0 1-2.8 0L3.5 13V4h9l7.7 7.4a1.3 1.3 0 0 1 0 1.8z"/><circle cx="8" cy="8.5" r="1.4"/>`;

ROUTES.sell = async (d) => {
  if (!me.address) return go('home');
  screen(`${backBtn(T.sellT)}<p class="hint">…</p>`);
  const [reg, mineR, sales] = await Promise.all([api('/api/registry').catch(() => ({ open: false })), api('/api/address/' + me.address).catch(() => ({})), salesNow()]);
  const names = (mineR.names || []).filter((n) => typeof n === 'string');
  if (!names.length || !reg.open) { screen(`${backBtn(T.sellT)}<div class="coop"><p class="hint">${esc(T.sellNoName)}</p></div><button class="link" data-go="market">${esc(T.marketT)}</button>`); app().querySelector('[data-go]').onclick = () => go('market'); return; }
  let name = names.includes(d?.name) ? d.name : names.includes(me.name) ? me.name : names[0];
  const tagOf = (n) => sales.find((s) => s.name === n && isMine(s.address));
  const draw = async () => {
    const tag = tagOf(name);
    const cell = name.includes('.') ? null : await hiveCell(name);
    const withSite = !!(cell && cell.site && cell.site.adres);
    screen(`${backBtn(T.sellT)}
${names.length > 1 ? `<div class="sellpick">${names.map((n) => `<button class="${n === name ? 'on' : ''}" data-n="${esc(n)}">${esc(n)}<small>.nim</small>${tagOf(n) ? '<i></i>' : ''}</button>`).join('')}</div>` : ''}
<div class="coop sellbox${tag ? ' listed' : ''}"><div class="me">${idn(me.address, 46)}<div style="min-width:0"><b class="name">${esc(name)}<em>.nim</em></b><small>${esc(tag ? T.sellOn(nim(tag.price, 0), daysLeft(tag.until)) : T.sellOff)}</small></div></div>
${withSite ? `<p class="hint sellsite">${esc(T.sellSite)} <a href="${HIVE_SITE}/#n=${encodeURIComponent(name)}" target="_blank" rel="noopener">${esc(T.sellSiteL)}</a></p>` : ''}
<label class="selllab">${esc(tag ? T.sellNew : T.sellPrice)}</label>
<div class="namebox"><input id="pr" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="500"><em>NIM</em></div>
<p class="hint">${esc(T.sellHint(reg.saleDays || 30))}</p>
<p class="hint sellsoon">${esc(T.sellSoon)}</p></div>
<button class="link" data-go="market">${esc(T.marketT)}</button><button class="link" id="togive">${esc(T.giveL)}</button>`,
    `${tag ? `<button class="btn" id="down">${esc(T.sellDown)}</button>` : ''}<button class="btn sale" id="go" disabled>${esc(tag ? T.sellChange : T.sellGo)}</button>`);
    app().querySelectorAll('[data-n]').forEach((b) => b.onclick = () => { name = b.dataset.n; draw(); });
    app().querySelector('[data-go]').onclick = () => go('market');
    $('#togive').onclick = () => go('give', { name });
    const pr = $('#pr'), goBtn = $('#go'), down = $('#down');
    const price = () => { const v = pr.value.replace(/[^0-9]/g, '').replace(/^0+/, ''); if (v !== pr.value) pr.value = v; return v ? Number(v) : 0; };
    pr.oninput = () => { const p = price(); goBtn.disabled = !(p >= 1 && p <= 999999999) || (tag && p * 1e5 === tag.price); };
    const wait = async (done, msg) => {
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        if (!$('#pr')) return;
        const fresh = await salesNow();
        if (done(fresh.find((s) => s.name === name))) { sales.length = 0; sales.push(...fresh); toast(msg); return draw(); }
      }
      draw();
    };
    goBtn.onclick = async () => {
      const p = price(); if (!p) return;
      goBtn.disabled = true; if (down) down.disabled = true; pr.disabled = true;
      try { await wallet.send(regTo(reg), 1, `sat:${name}:${p}`); } catch (e) { walletError(e); return draw(); }
      toast(T.sellSent);
      wait((s) => s && s.price === p * 1e5, T.sellDone(name + '.nim'));
    };
    if (down) down.onclick = async () => {
      goBtn.disabled = true; down.disabled = true; pr.disabled = true;
      try { await wallet.send(regTo(reg), 1, 'satma:' + name); } catch (e) { walletError(e); return draw(); }
      toast(T.sellSent);
      wait((s) => !s, T.sellDownDone(name + '.nim'));
    };
  };
  draw();
};

// Everyone can look, with or without a name of their own. Two shelves: names that come with their Hive site, and names alone.
ROUTES.market = async (d) => {
  let kind = d?.kind === 'name' ? 'name' : 'site';
  screen(`${backBtn(T.marketT)}<p class="hint">…</p>`);
  const sales = await salesNow();
  await hiveCell('');
  const cellOf = (n) => (hiveList || []).find((p) => p.isim === n);
  const rows = sales.map((s) => { const c = s.name.includes('.') ? null : cellOf(s.name); return { ...s, site: !!(c?.satis?.site && c.site && c.site.adres), text: String(c?.satis?.yazi || '').slice(0, 140), cell: !s.name.includes('.') }; });
  if (!d?.kind && !rows.some((r) => r.site)) kind = 'name';
  const draw = () => {
    const list = rows.filter((r) => (kind === 'site') === r.site);
    screen(`${backBtn(T.marketT)}<p class="hint">${esc(T.marketHint)}</p>
<div class="mktabs"><button class="${kind === 'site' ? 'on' : ''}" data-k="site">${esc(T.marketSite)} (${rows.filter((r) => r.site).length})</button><button class="${kind === 'name' ? 'on' : ''}" data-k="name">${esc(T.marketName)} (${rows.filter((r) => !r.site).length})</button></div>
${list.length ? list.map((r) => `<div class="mkrow">${idn(r.address, 40)}<span class="mkn"><b>${esc(r.name)}<em>.nim</em></b>${r.text ? `<small>${esc(r.text)}</small>` : ''}<small class="mkm">${esc(isMine(r.address) ? T.marketMine : T.marketLeft(daysLeft(r.until)))}${r.cell ? ` · <a href="${HIVE_SITE}/#n=${encodeURIComponent(r.name)}" target="_blank" rel="noopener">${esc(T.marketSee)}</a>` : ''}</small></span><span class="mkp"><b>${nim(r.price, 0)}</b><small>NIM</small>${isMine(r.address) ? '' : r.reserved && Date.now() < r.reserved.until && !isMine(r.reserved.by) ? `<em>${esc(T.heldTag(minsLeft(r.reserved.until)))}</em>` : `<button class="btn sale buybtn" data-buy="${esc(r.name)}">${esc(T.buyGo)}</button>`}</span></div>`).join('') : `<div class="coop"><p class="hint">${esc(T.marketNone)}</p></div>`}
<p class="hint sellsoon">${esc(T.sellSoon)}</p>`);
    app().querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { kind = b.dataset.k; draw(); });
    app().querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => go('buy', { name: b.dataset.buy }));
  };
  draw();
};

// ---- a name moves to another wallet ----
// The owner offers it: 1 luna to the registry + "ver:<name>:<recipient>" (the recipient's 20 address bytes as base64url, so a 32-letter name still fits the
// 64-byte note); "vazgec:<name>" takes the offer back. The recipient accepts with "al:<name>" from their own wallet, no sooner than transferWaitHours after
// the offer and within transferOpenDays. Only that acceptance moves the name (rules.mjs), so it cannot land on a mistyped or unwilling address.
const NQ32 = '0123456789ABCDEFGHJKLMNPQRSTUVXY';
function recipientCode(address) {
  const c = compact(address); if (!isAddr(c)) return null;
  let bits = '', bin = '';
  for (const ch of c.slice(4)) bits += NQ32.indexOf(ch).toString(2).padStart(5, '0');
  for (let i = 0; i < 20; i++) bin += String.fromCharCode(parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const myTransfers = () => api('/api/transfers/' + me.address).then((t) => ({ incoming: t.incoming || [], outgoing: t.outgoing || [] })).catch(() => ({ incoming: [], outgoing: [] }));
const hoursLeft = (t) => Math.max(1, Math.ceil((Number(t) - Date.now()) / 3600e3));

ROUTES.give = async (d) => {
  if (!me.address) return go('home');
  screen(`${backBtn(T.giveT)}<p class="hint">…</p>`);
  const [reg, mineR, tr] = await Promise.all([api('/api/registry').catch(() => ({ open: false })), api('/api/address/' + me.address).catch(() => ({})), myTransfers()]);
  const names = (mineR.names || []).filter((n) => typeof n === 'string');
  if (!names.length || !reg.open) { screen(`${backBtn(T.giveT)}<div class="coop"><p class="hint">${esc(T.sellNoName)}</p></div>`); return; }
  let name = names.includes(d?.name) ? d.name : names.includes(me.name) ? me.name : names[0];
  const wait = reg.transferWaitHours || 12, open = reg.transferOpenDays || 7;
  const draw = async () => {
    const out = tr.outgoing.find((o) => o.name === name);
    const cell = name.includes('.') ? null : await hiveCell(name);
    const fits = new TextEncoder().encode(`ver:${name}:`).length + 27 <= 64;
    screen(`${backBtn(T.giveT)}
${names.length > 1 ? `<div class="sellpick">${names.map((n) => `<button class="${n === name ? 'on' : ''}" data-n="${esc(n)}">${esc(n)}<small>.nim</small>${tr.outgoing.some((o) => o.name === n) ? '<i></i>' : ''}</button>`).join('')}</div>` : ''}
<div class="coop sellbox"><div class="me">${idn(me.address, 46)}<div style="min-width:0"><b class="name">${esc(name)}<em>.nim</em></b><small>${esc(out ? T.giveOn : T.giveOff)}</small></div></div>
${out ? `<div class="givebox">${idn(out.to, 40)}<span><b>${esc(out.toName ? out.toName + '.nim' : short(out.to))}</b><small>${esc(Date.now() < out.acceptFrom ? T.giveWaits(hoursLeft(out.acceptFrom)) : T.giveReady(daysLeft(out.until)))}</small></span></div>
<p class="hint">${esc(T.giveBackHint)}</p>`
    : !fits ? `<p class="hint">${esc(T.giveLong)}</p>`
    : `<label class="selllab">${esc(T.giveTo)}</label>
<div class="namebox givein"><input id="to" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="${esc(T.toHint)}"></div><div class="givebox" id="who" hidden></div>
<p class="hint">${esc(T.giveHint(wait, open))}</p>
${cell && cell.site ? `<p class="hint sellsoon">${esc(T.giveSite)}</p>` : ''}`}</div>`,
    out ? `<button class="btn" id="back">${esc(T.giveBack)}</button>` : fits ? `<button class="btn sale" id="go" disabled>${esc(T.giveGo)}</button>` : '');
    app().querySelectorAll('[data-n]').forEach((b) => b.onclick = () => { name = b.dataset.n; draw(); });
    const poll = async (done, msg) => {
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        if (!$('.sellbox')) return;
        const fresh = await myTransfers();
        if (done(fresh.outgoing.find((o) => o.name === name))) { tr.outgoing = fresh.outgoing; toast(msg); return draw(); }
      }
      draw();
    };
    const back = $('#back');
    if (back) back.onclick = async () => {
      back.disabled = true;
      try { await wallet.send(regTo(reg), 1, 'vazgec:' + name); } catch (e) { walletError(e); return draw(); }
      toast(T.sellSent); poll((o) => !o, T.giveBackDone(name + '.nim'));
    };
    const to = $('#to'), goBtn = $('#go');
    if (!to) return;
    let who = null, sure = false, seq = 0, deb;
    to.oninput = () => {
      clearTimeout(deb); who = null; sure = false; goBtn.disabled = true; goBtn.textContent = T.giveGo; $('#who').hidden = true;
      deb = setTimeout(async () => {
        const my = ++seq, r = await resolveWho(to.value);
        if (my !== seq || !$('#who')) return;
        const box = $('#who'); box.hidden = !r;
        if (!r) return;
        if (r.missing || !r.address) { box.innerHTML = `<span class="ok warn">${esc(T.noName)}</span>`; return; }
        if (isMine(r.address)) { box.innerHTML = `<span class="ok warn">${esc(T.giveSelf)}</span>`; return; }
        who = r;
        box.innerHTML = `${idn(r.address, 40)}<span><b>${esc(r.name ? r.name + '.nim' : short(r.address))}</b><small class="mono">${esc(pretty(r.address))}</small></span>`;
        paintIdenticons(box); goBtn.disabled = false;
      }, 300);
    };
    goBtn.onclick = async () => {
      if (!who) return;
      // two taps: the second one names the recipient once more
      if (!sure) { sure = true; goBtn.textContent = T.giveSure(name + '.nim', who.name ? who.name + '.nim' : short(who.address)); return; }
      const code = recipientCode(who.address); if (!code) return;
      goBtn.disabled = true; to.disabled = true;
      const target = compact(who.address);
      try { await wallet.send(regTo(reg), 1, `ver:${name}:${code}`); } catch (e) { walletError(e); return draw(); }
      toast(T.sellSent); poll((o) => o && compact(o.to) === target, T.giveDone(name + '.nim'));
    };
  };
  draw();
};

ROUTES.take = async () => {
  if (!me.address) return go('home');
  screen(`${backBtn(T.takeT)}<p class="hint">…</p>`);
  const [reg, tr] = await Promise.all([api('/api/registry').catch(() => ({ open: false })), myTransfers()]);
  const draw = () => {
    screen(`${backBtn(T.takeT)}<p class="hint">${esc(T.takeHint(reg.transferWaitHours || 12))}</p>
${tr.incoming.length ? tr.incoming.map((o, i) => `<div class="mkrow">${idn(o.from, 40)}<span class="mkn"><b>${esc(o.name)}<em>.nim</em></b><small>${esc(T.takeFrom(o.fromName ? o.fromName + '.nim' : short(o.from)))}</small><small class="mkm">${esc(Date.now() < o.acceptFrom ? T.takeWaits(hoursLeft(o.acceptFrom)) : T.giveReady(daysLeft(o.until)))}</small></span>
<button class="btn sale takebtn" data-i="${i}" ${Date.now() < o.acceptFrom ? 'disabled' : ''}>${esc(T.takeGo)}</button></div>`).join('') : `<div class="coop"><p class="hint">${esc(T.takeNone)}</p></div>`}`);
    app().querySelectorAll('[data-i]').forEach((b) => b.onclick = async () => {
      const o = tr.incoming[b.dataset.i];
      app().querySelectorAll('[data-i]').forEach((x) => { x.disabled = true; });
      try { await wallet.send(regTo(reg), 1, 'al:' + o.name); } catch (e) { walletError(e); return draw(); }
      toast(T.sellSent);
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        if (!$('.takebtn')) return;
        const n = await api('/api/name/' + encodeURIComponent(o.name)).catch(() => null);
        if (n?.address && isMine(n.address)) { toast(T.takeDone(o.name + '.nim')); await loadMe(); return go('home'); }
      }
      tr.incoming = (await myTransfers()).incoming; draw();
    });
  };
  draw();
};

// ---- buying a listed name: reserve, then pay ----
// Both payments go from the buyer straight to the seller's wallet; the registry only reads them (rules.mjs):
//   1. "ayir:<name>:<price>" with the deposit reserves the name for holdMinutes (the deposit is part of the price and is not returned);
//   2. "bedel:<name>" with the rest: when the price is reached the name moves to the buyer.
// The seller's address comes from the registry's answer, so the screen shows its picture and the buyer confirms with a second tap before anything is sent.
const minsLeft = (t) => Math.max(1, Math.ceil((Number(t) - Date.now()) / 60e3));
ROUTES.buy = async (d) => {
  const name = String(d?.name || '').toLowerCase();
  screen(`${backBtn(T.buyT)}<p class="hint">…</p>`);
  if (!me.address) { screen(`${backBtn(T.buyT)}<div class="coop"><p class="hint">${esc(T.openInPay)}</p></div>`); return; }
  const reg = await api('/api/registry').catch(() => ({}));
  let sure = false, busy = false, lost = false;
  const draw = async () => {
    const r = await api('/api/name/' + encodeURIComponent(name)).catch(() => null);
    if (!$('.back')) return;
    const s = r?.sale, seller = r?.address ? compact(r.address) : null;
    if (r?.address && isMine(r.address)) {
      screen(`${backBtn(T.buyT)}<div class="coop sellbox"><div class="me">${idn(r.address, 46)}<div style="min-width:0"><b class="name">${esc(name)}<em>.nim</em></b><small>${esc(r.moved?.sold ? T.buyDone(name + '.nim') : T.marketMine)}</small></div></div></div>`);
      return;
    }
    if (!s || !seller) { screen(`${backBtn(T.buyT)}<div class="coop"><p class="hint">${esc(T.buyGone)}</p></div><button class="link" data-go="market">${esc(T.marketT)}</button>`); app().querySelector('[data-go]').onclick = () => go('market'); return; }
    const price = Math.round(s.price / 1e5), hold = s.reserved && Date.now() < s.reserved.until ? s.reserved : null, mine = !!hold && isMine(hold.by);
    const rest = mine ? Math.max(0, s.price - hold.paid) : 0;
    const cell = name.includes('.') ? null : await hiveCell(name);
    const withSite = !!(cell?.satis?.site);
    screen(`${backBtn(T.buyT)}
<div class="coop sellbox listed"><div class="me">${idn(seller, 46)}<div style="min-width:0"><b class="name">${esc(name)}<em>.nim</em></b><small>${esc(withSite ? T.marketSite : T.marketName)} · ${nim(s.price, 0)} NIM</small></div></div>
${cell?.satis?.yazi ? `<p class="hint buytext">${esc(String(cell.satis.yazi).slice(0, 400))}</p>` : ''}
<div class="givebox">${idn(seller, 40)}<span><b>${esc(T.buySeller)}</b><small class="mono">${esc(pretty(seller))}</small></span></div>
<div class="recipe"><div><span>${esc(T.buyPrice)}</span><b>${nim(s.price, 0)} NIM</b></div><div><span>${esc(T.buyDep)}</span><b>${nim(s.deposit)} NIM</b></div>${mine ? `<div><span>${esc(T.buyPaid)}</span><b>${nim(hold.paid)} NIM</b></div><div><span>${esc(T.buyRest)}</span><b>${nim(rest)} NIM</b></div>` : ''}</div>
<p class="hint">${esc(mine ? T.buyMineHint(minsLeft(hold.until)) : hold ? T.buyHeld(minsLeft(hold.until)) : r.transfer ? T.buyOffered : T.buyHint(reg.holdMinutes || 30))}</p>
${lost ? `<p class="hint sellsoon">${esc(T.buyLost)}</p>` : ''}</div>`,
    mine ? `<button class="btn sale" id="pay">${esc(T.buyPay(nim(rest)))}</button>` : hold || r.transfer ? `<button class="btn" id="again">${esc(T.retry)}</button>` : `<button class="btn sale" id="hold">${esc(T.buyHold(nim(s.deposit)))}</button>`);
    const again = $('#again'); if (again) again.onclick = () => draw();
    const holdBtn = $('#hold'), payBtn = $('#pay');
    if (holdBtn) holdBtn.onclick = async () => {
      if (busy) return;
      if (!sure) { sure = true; holdBtn.textContent = T.buySure(nim(s.deposit), short(seller)); return; }
      busy = true; holdBtn.disabled = true;
      try { await wallet.send(seller, s.deposit, `ayir:${name}:${price}`); } catch (e) { walletError(e); busy = false; sure = false; return draw(); }
      toast(T.sellSent);
      for (let i = 0; i < 30; i++) {
        await new Promise((ok) => setTimeout(ok, 4000));
        if (!$('.sellbox')) return;
        const n = await api('/api/name/' + encodeURIComponent(name)).catch(() => null);
        const h = n?.sale?.reserved;
        if (h && isMine(h.by)) break;
        if ((n?.address && isMine(n.address)) || (h && !isMine(h.by) && i > 4)) { lost = !(n?.address && isMine(n.address)); break; }
      }
      busy = false; sure = false; draw();
    };
    if (payBtn) payBtn.onclick = async () => {
      if (busy || !rest) return;
      busy = true; payBtn.disabled = true;
      try { await wallet.send(seller, rest, 'bedel:' + name); } catch (e) { walletError(e); busy = false; return draw(); }
      toast(T.sellSent);
      for (let i = 0; i < 30; i++) {
        await new Promise((ok) => setTimeout(ok, 4000));
        if (!$('.sellbox')) return;
        const n = await api('/api/name/' + encodeURIComponent(name)).catch(() => null);
        if (n?.address && isMine(n.address)) { toast(T.buyDone(name + '.nim')); await loadMe(); break; }
      }
      busy = false; draw();
    };
    // the clock of a running reservation
    if (hold) every(20000, () => { if ($('.sellbox') && !busy) draw(); });
  };
  draw();
};

async function start() {
  try { const t = localStorage.getItem('pg_tema'); if (t === 'gece' || t === 'gunduz') document.documentElement.dataset.tema = t; } catch {}
  const sky = document.createElement('div'); sky.className = 'sky';
  sky.innerHTML = `<i class="cloud" style="left:-20px;top:70px"></i><i class="cloud" style="right:-10px;top:120px;transform:scale(.7)"></i>` + [[10, 70], [30, 40], [80, 170], [55, 90], [88, 60], [24, 150]].map(([x, y]) => `<i class="star" style="left:${x}%;top:${y}px"></i>`).join('') + sahneHTML();
  document.body.prepend(sky);
  const temaBtn = document.createElement('button'); temaBtn.className = 'temabtn'; temaBtn.type = 'button';
  const temaAd = () => temaBtn.setAttribute('aria-label', isNight() ? ({ tr: 'Gündüze geç', es: 'Cambiar a día' }[lang] || 'Switch to day') : ({ tr: 'Geceye geç', es: 'Cambiar a noche' }[lang] || 'Switch to night'));
  const temaDegis = () => { const t = isNight() ? 'gunduz' : 'gece'; document.documentElement.dataset.tema = t; try { localStorage.setItem('pg_tema', t); } catch {} temaAd(); };
  // slow switch on desktop (sun and moon turn), instant on phones and in Nimiq Pay
  temaBtn.onclick = () => { if (!matchMedia('(min-width: 1000px) and (hover: hover)').matches) return temaDegis(); if (temaBtn.classList.contains('don')) return; temaBtn.classList.add('don'); setTimeout(temaDegis, 280); setTimeout(() => temaBtn.classList.remove('don'), 720); };
  temaAd(); document.body.append(temaBtn);
  const dilBtn = document.createElement('button'); dilBtn.className = 'dilbtn'; dilBtn.type = 'button';
  // one button, three languages: a tap moves to the next one (EN → ES → TR)
  const DIL_AD = { en: 'English', es: 'Español', tr: 'Türkçe' };
  const sonraki = () => LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  const dilAd = () => { dilBtn.innerHTML = LANGS.map((l) => `<b${lang === l ? ' class="on"' : ''}>${l.toUpperCase()}</b>`).join(''); dilBtn.setAttribute('aria-label', DIL_AD[sonraki()]); };
  dilBtn.onclick = () => {
    const l = sonraki();
    try { localStorage.setItem('pg_dil', l); } catch {}
    setLang(l, true); dilAd(); temaAd();
    const s = history.state; render(s?.view || 'home', s?.data);
  };
  dilAd(); document.body.append(dilBtn);
  app().innerHTML = `<div class="brand">${logo()}${esc(T.app)}</div>`;
  const loading = loadMe();
  let seen = false;
  try { seen = sessionStorage.getItem('pg_splash') === '1'; sessionStorage.setItem('pg_splash', '1'); } catch {}
  if (!seen) await playSplash({ title: T.app, tagline: T.tagline, ready: Promise.race([loading, new Promise((ok) => setTimeout(ok, 600))]) });
  let loaded = false; loading.then(() => { loaded = true; });
  await new Promise((ok) => setTimeout(ok, 0));
  if (!loaded) app().innerHTML = `<div class="brand">${logo()}${esc(T.app)}</div><div class="wire"><div class="perch" style="left:calc(50% - 46px);top:40px"><div class="g">${perched()}</div></div></div><p class="hint" style="text-align:center">${esc(T.walletWait)}</p>`;
  await Promise.all([loading, depoReady]);
  const m =(location.hash.match(/^#(r|s|n|b)=([0-9a-z.-]{1,66})$/) || location.pathname.match(/^\/(r|s|n)\/([0-9a-z-]{1,40})$/));
  const first = !m ? ['home', {}] : m[1] === 'r' ? ['req', { id: m[2] }] : m[1] === 's' ? ['splitv', { id: m[2] }] : m[1] === 'b' ? ['buy', { name: m[2] }] : ['send', { to: m[2] + '.nim' }];
  try { history.replaceState({ view: 'home', data: {} }, '', LOCAL ? '/' : undefined); } catch {}
  if (first[0] !== 'home') try { history.pushState({ view: first[0], data: first[1] }, ''); } catch {}
  render(first[0], first[1]);
}
start();
