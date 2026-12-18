// Turn a bank narration into a readable merchant name and a category.
//   "UPI/DR/412345678901/SWIGGY/YESB/swiggy@ybl/Payment" -> Swiggy (food)
//   "UPI-RAMESH TEA STALL-q123@ybl-..."                   -> Ramesh Tea Stall (chai)

const BRANDS = [
  ['Swiggy Instamart', /instamart/, 'quick'],
  ['Swiggy', /swiggy|bundl technologies/, 'food'],
  ['Zomato', /zomato/, 'food'],
  ['Blinkit', /blinkit|grofers/, 'quick'],
  ['Zepto', /zepto|kiranakart/, 'quick'],
  ['BigBasket', /bigbasket|bbnow|supermarket grocery/, 'quick'],
  ['DMart', /dmart|avenue supermarts/, 'grocery'],
  ['JioMart', /jiomart|reliance retail|reliance smart/, 'shopping'],
  ['Zudio', /zudio/, 'shopping'],
  ['Westside', /westside|trent limited/, 'shopping'],
  ['Ratnadeep', /ratnadeep/, 'grocery'],
  ["Namdhari's", /namdhari/, 'grocery'],
  ["Nature's Basket", /nature'?s basket/, 'grocery'],
  ['More', /more retail|\bmore supermarket/, 'grocery'],
  ["Spencer's", /spencer'?s/, 'grocery'],
  ['Decathlon', /decathlon/, 'shopping'],
  ['IKEA', /ikea/, 'shopping'],
  ["McDonald's", /mc ?donald|hardcastle|westlife/, 'eatout'],
  ['Subway', /\bsubway\b/, 'eatout'],
  ["Domino's", /domino|jubilant/, 'eatout'],
  ['KFC', /\bkfc\b|devyani/, 'eatout'],
  ['Burger King', /burger king|restaurant brands asia/, 'eatout'],
  ['Flipkart', /flipkart/, 'shopping'],
  ['Amazon', /amazon|amzn/, 'shopping'],
  ['Myntra', /myntra/, 'shopping'],
  ['Ajio', /ajio/, 'shopping'],
  ['Meesho', /meesho/, 'shopping'],
  ['Nykaa', /nykaa/, 'shopping'],
  ['Uber', /uber/, 'travel'],
  ['Ola', /\bola\b|ani technologies/, 'travel'],
  ['Rapido', /rapido|roppen/, 'travel'],
  ['Namma Yatri', /namma ?yatri|juspay/, 'travel'],
  ['Namma Metro', /bmrcl|namma metro/, 'travel'],
  // Trips: flights, trains, stays. Kept apart from everyday cabs and metro.
  ['IRCTC', /irctc/, 'trip'],
  ['IndiGo', /indigo|interglobe/, 'trip'],
  ['Air India', /air ?india|vistara|tata sia/, 'trip'],
  ['Akasa Air', /akasa/, 'trip'],
  ['SpiceJet', /spicejet/, 'trip'],
  ['MakeMyTrip', /makemytrip|make my trip/, 'trip'],
  ['Goibibo', /goibibo|ibibo/, 'trip'],
  ['Cleartrip', /cleartrip/, 'trip'],
  ['ixigo', /ixigo|le travenues/, 'trip'],
  ['EaseMyTrip', /easemytrip|easy trip planners/, 'trip'],
  ['Airbnb', /airbnb/, 'trip'],
  ['OYO', /\boyo\b|oravel/, 'trip'],
  ['FASTag', /fastag/, 'fuel'],
  ['Netflix', /netflix/, 'fun'],
  ['Spotify', /spotify/, 'fun'],
  ['BookMyShow', /bookmyshow|bigtree/, 'fun'],
  ['PVR INOX', /\bpvr\b|\binox\b/, 'fun'],
  ['Cinepolis', /cinepolis/, 'fun'],
  ['Prime Video', /prime video/, 'fun'],
  ['YouTube', /youtube|google play/, 'fun'],
  ['Hotstar', /hotstar|jiocinema|jiostar|novi digital/, 'fun'],
  ['Starbucks', /starbucks|tata starbucks/, 'coffee'],
  ['Third Wave Coffee', /third wave/, 'coffee'],
  ['Blue Tokai', /blue tokai/, 'coffee'],
  ['Chaayos', /chaayos/, 'chai'],
  ['Chai Point', /chai ?point|mountain trail/, 'chai'],
  ['Jio', /\bjio\b|reliance jio/, 'bills'],
  ['Airtel', /airtel/, 'bills'],
  ['Tata Play', /tata play|tata sky/, 'bills'],
  ['Vi', /vodafone idea|vodafone/, 'bills'],
  ['BESCOM', /bescom/, 'bills'],
  ['Electricity', /electricity|power|tneb|msedcl|tata power/, 'bills'],
  ['CRED', /\bcred\b|dreamplug/, 'bills'],
  ['Zerodha', /zerodha/, 'invest'],
  ['Groww', /groww|nextbillion/, 'invest'],
  ['SIP', /\bsip\b|mutual fund|bse limited|indian clearing/, 'invest'],
  ['Cult.fit', /cult\.?fit|curefit/, 'health'],
  ['Pharmacy', /pharmacy|medplus|apollo|1mg|netmeds|pharmeasy/, 'health'],
  ['Petrol', /petrol|fuel|filling station|service stati|hpcl|bpcl|indian oil|iocl|shell/, 'fuel'],
  ['ATM cash', /\batm\b|cash wdl|nwd|cash withdrawal/, 'cash'],
  // A loan instalment: never a subscription, a shop on a share card, or a joke.
  ['Loan EMI', /loan install|loan repay|\bemi\b/, 'loan'],
];

const CHAI = /\b(tea|chai|chaa|tapri|tea stall|tea point|chai wala|chaiwala|chaayos)\b/;
// Generic names, for payees no brand rule caught.
const STAY =
  /\b(resorts?|guest ?house|home ?stay|residency|lodge|hospitality|hospitalities|vivanta|zostel|treebo|fabhotels?)\b/;
const GROCERY =
  /\b(kirana|provisions?|general stores?|departmental|super ?market|dairy|milk|vegetables?|sabzi|fruits|farm fresh|grocery|groceries)\b/;
const HEALTH =
  /\b(medicals?|medicines?|chemists?|pharma|clinic|hospital|dental|diagnostics?|healthcare|health care|labs?)\b/;
const FOOD_PLACE =
  /\b(hotel|cafe|caf[eé]|restaurant|bakery|bakers|darshini|tiffin|canteen|mess|biryani|juice|sweets|dhaba|food)\b/;

const NOISE = new Set([
  'UPI',
  'DR',
  'CR',
  'P2M',
  'P2A',
  'POS',
  'IMPS',
  'NEFT',
  'RTGS',
  'ACH',
  'NACH',
  'MMT',
  'INB',
  'BIL',
  'ONL',
  'PAYMENT',
  'PAY',
  'PAID',
  'TO',
  'FROM',
  'SENT',
  'RECEIVED',
  'TRANSFER',
  'TXN',
  'REF',
  'NO',
  'UPIINTENT',
  'COLLECT',
  'REQUEST',
  'PAYMENT FROM PHONE',
  'PAYMENT FROM PHONEPE',
  'PAY TO',
  'NA',
  'NULL',
  'UPI TRANSACTION',
  'YES BANK',
  'YESB',
  'HDFC',
  'ICIC',
  'SBIN',
  'AXIS',
  'UTIB',
  'PYTM',
  'KKBK',
  'IDFB',
  'PAYTM',
]);

function titleCase(s) {
  return s
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\b(Pvt|Ltd|Private|Limited|India|Llp)\b\.?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Statement lines can run on into the next line's "Transaction ID ..." or
// "UTR No. ...", and some names arrive URL-encoded (SAMPLE20MEDIA = SAMPLE MEDIA).
function cleanNarration(narration) {
  return narration.replace(/\s+(transaction id|utr no|upi ref)\b.*$/i, '').replace(/(?<=[A-Za-z])20(?=[A-Za-z])/g, ' ');
}

function pickName(narration) {
  const up = narration.toUpperCase();

  // UPI app statements: "Paid to Ramesh Tea Stall" / "Received from Priya"
  const m = up.match(/(?:PAID TO|SENT TO|RECEIVED FROM|PAYMENT TO|TRANSFER TO|TRANSFER FROM)\s+([A-Z0-9 .&'-]{2,40})/);
  if (m) return m[1].replace(/\s+(UPI|TRANSACTION|REF|ID)\b.*$/, '').trim();

  const parts = up
    .replace(/[|\\]/g, '/')
    .split(/\/|-(?=\S)|\s{2,}|:/)
    .map((p) => p.trim())
    .filter(Boolean);

  let vpa = null;
  for (const p of parts) {
    if (p.includes('@')) {
      vpa = vpa || p.split('@')[0];
      continue;
    }
    if (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(p)) continue; // IFSC code
    // Drop words with digits (refs, card numbers) and banking noise.
    const words = p.split(/\s+/).filter((w) => !/\d/.test(w) && !NOISE.has(w) && !/^X+$/.test(w));
    const cleaned = words.join(' ').trim();
    if (cleaned.length < 3 || !/[A-Z]{2}/.test(cleaned) || NOISE.has(cleaned)) continue;
    return cleaned;
  }
  if (vpa) return vpa.replace(/[._]/g, ' ').replace(/\d+/g, '').trim() || 'UPI payment';
  return 'Other';
}

// Payees that may be a shop but must never be named on a share card: a
// chemist, clinic or hospital as "My #1" would tell the world about someone's
// health, and a loan about their money troubles.
const UNSHAREABLE = new Set(['health', 'loan']);

// Words that mark a business, not a person.
const BUSINESS =
  /\b(store|stores|mart|shop|electricals?|electronics|traders?|enterprises?|agency|agencies|services|pvt|ltd|llp|limited|pg|hostel|medicals?|pharmacy|bakery|sweets?|mithai|kirana|general|supermarket|hardware|motors|garage|salon|parlour|clinic|hospital|fruits|veg|vegetables|corner|centre|center|foods?|bar|restaurant|hotel|cafe|caterers|tailors?|laundry|dry clean|xerox|petrol|fuel|filling|travels|tours|school|college|academy|institute|society|associates|industries|solutions|technologies|systems)\b/i;

export function merchantOf(narration) {
  const lower = narration.toLowerCase();
  for (const [name, re, category] of BRANDS) {
    if (re.test(lower)) {
      const shop = category !== 'loan';
      return { name, category, shop, shareable: shop && !UNSHAREABLE.has(category) };
    }
  }
  const raw = pickName(cleanNarration(narration));
  const name = titleCase(raw).slice(0, 32) || 'Other';
  const ln = name.toLowerCase();
  let category = 'other';
  if (CHAI.test(ln) || CHAI.test(lower)) category = 'chai';
  else if (STAY.test(ln)) category = 'trip';
  else if (HEALTH.test(ln)) category = 'health';
  else if (GROCERY.test(ln)) category = 'grocery';
  else if (FOOD_PLACE.test(ln)) category = 'eatout';
  // A shop by its own name. A person paid with "chai" in the note is still a
  // person, so their name never reaches a share.
  const shop = [CHAI, STAY, HEALTH, GROCERY, FOOD_PLACE, BUSINESS].some((re) => re.test(ln));
  return { name, category, shop, shareable: shop && !UNSHAREABLE.has(category) };
}
