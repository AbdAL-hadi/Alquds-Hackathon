export const HOSPITALITY_DATASET_VERSION = 'hospitality-v1';

const verifiedAt = new Date('2026-09-19T00:00:00.000Z');

const entries = [
  {
    slug: 'abu-shukri-jerusalem', placeType: 'restaurant', osmType: 'node', osmId: '4995235125',
    name: { ar: '\u0623\u0628\u0648 \u0634\u0643\u0631\u064a', en: 'Abu Shukri' },
    address: { ar: '\u0627\u0644\u0628\u0644\u062f\u0629 \u0627\u0644\u0642\u062f\u064a\u0645\u0629\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Old City, Jerusalem' },
    coordinates: [35.2325052, 31.7795965], cuisineType: { ar: '\u0645\u062d\u0644\u064a', en: 'Regional' },
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/5/50/150006_jerusalem_-_old_city_abu_shukri_hummus_PikiWiki_Israel.jpg',
  },
  {
    slug: 'azura-jerusalem', placeType: 'restaurant', osmType: 'node', osmId: '5018172022',
    name: { ar: '\u0623\u0632\u0648\u0631\u0627', en: 'Azura' },
    address: { ar: '\u0646\u062d\u0644\u0627\u062a\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Nahalat, Jerusalem' },
    coordinates: [35.2121265, 31.7847203], cuisineType: { ar: '\u0645\u062d\u0644\u064a', en: 'Regional' },
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/8/83/Azura_restaurant%2C_Machne_Yehuda_Market_Jerusalem_%2809-07-2007%29.jpg',
  },
  {
    slug: 'machneyuda-jerusalem', placeType: 'restaurant', osmType: 'node', osmId: '2838914554',
    name: { ar: '\u0645\u0627\u062e\u0646\u064a\u0648\u062f\u0627', en: 'Machneyuda' },
    address: { ar: '\u0628\u064a\u062a \u064a\u0639\u0642\u0648\u0628\u060c \u0627\u0644\u0642\u062f\u0633', en: "Beit Ya'akov, Jerusalem" },
    coordinates: [35.2111975, 31.785213], cuisineType: { ar: '\u0645\u062a\u0648\u0633\u0637\u064a \u0648\u0645\u062d\u0644\u064a', en: 'Mediterranean and regional' }, websiteUrl: 'https://www.machneyuda.co.il/',
    imageUrl: 'https://static.wixstatic.com/media/6a743b_58267a0c2a3a4adba07955c740db7423~mv2_d_6794_4535_s_4_2.jpg/v1/fill/w_2500,h_1668,al_c/6a743b_58267a0c2a3a4adba07955c740db7423~mv2_d_6794_4535_s_4_2.jpg',
  },
  {
    slug: 'tmol-shilshom-jerusalem', placeType: 'restaurant', osmType: 'node', osmId: '13535431417',
    name: { ar: '\u062a\u0645\u0648\u0644 \u0634\u0644\u0634\u0648\u0645', en: 'Tmol Shilshom' },
    address: { ar: '\u0627\u0644\u0645\u062c\u0645\u0639 \u0627\u0644\u0631\u0648\u0633\u064a\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Russian Compound, Jerusalem' },
    coordinates: [35.2199538, 31.7813344],
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/0/0b/Tmol_Shishom_Cafe_-_The_Entrance_from_the_Yard.jpg',
  },
  {
    slug: 'armenian-tavern-jerusalem', placeType: 'restaurant', osmType: 'node', osmId: '5708558921',
    name: { ar: '\u0627\u0644\u062d\u0627\u0646\u0629 \u0627\u0644\u0623\u0631\u0645\u0646\u064a\u0629', en: 'Armenian Tavern' },
    address: { ar: '\u0627\u0644\u0642\u062f\u0633 \u0627\u0644\u0634\u0631\u0642\u064a\u0629\u060c \u0627\u0644\u0642\u062f\u0633', en: 'East Jerusalem, Jerusalem' },
    coordinates: [35.2288537, 31.7754422], cuisineType: { ar: '\u0623\u0631\u0645\u0646\u064a', en: 'Armenian' },
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/6/6a/Armenian_Tavern_in_Jerusalem.jpg',
  },
  {
    slug: 'the-eucalyptus-restaurant-jerusalem', placeType: 'restaurant', osmType: 'node', osmId: '4323468589',
    name: { ar: '\u0645\u0637\u0639\u0645 \u0627\u0644\u0643\u0627\u0641\u0648\u0631', en: 'The Eucalyptus Restaurant' },
    address: { ar: '\u064a\u0645\u064a\u0646 \u0645\u0648\u0634\u064a\u0647\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Yemin Moshe, Jerusalem' },
    coordinates: [35.2270496, 31.7745928], cuisineType: { ar: '\u0645\u062d\u0644\u064a', en: 'Regional and local' },
    phone: '+972-2-6244331', websiteUrl: 'https://www.the-eucalyptus.com/', openingHours: 'Su-Th 18:00-23:00; Sa 20:15-23:00', amenities: ['Wi-Fi'], bestTime: ['evening'],
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/2/25/Jerusalem_Restaurant_%28Ecaliptus%29_%288115597651%29.jpg',
  },
  {
    slug: 'hummus-ben-sira-jerusalem', placeType: 'restaurant', osmType: 'node', osmId: '561068686',
    name: { ar: '\u062d\u0645\u0635 \u0628\u0646 \u0633\u064a\u0631\u0627', en: 'Hummus Ben Sira' },
    address: { ar: '\u0627\u0644\u0645\u062c\u0645\u0639 \u0627\u0644\u0631\u0648\u0633\u064a\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Russian Compound, Jerusalem' },
    coordinates: [35.2219463, 31.7789324], cuisineType: { ar: '\u062d\u0645\u0635 \u0648\u0645\u0637\u0628\u062e \u0645\u062d\u0644\u064a', en: 'Hummus and local cuisine' },
    imageUrl: 'https://cdn.tasteatlas.com/images/restaurants/9c65e23757d340ae8ea85d94d17dc2a2.jpg?m=facebook',
  },
  {
    slug: 'philadelphia-restaurant-jerusalem', placeType: 'restaurant', osmType: 'node', osmId: '4894306921',
    name: { ar: '\u0645\u0637\u0639\u0645 \u0641\u064a\u0644\u0627\u062f\u0644\u0641\u064a\u0627', en: 'Philadelphia Restaurant' },
    address: { ar: '\u0634\u0627\u0631\u0639 \u0635\u0644\u0627\u062d \u0627\u0644\u062f\u064a\u0646\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Salah al-Din Street, Jerusalem' },
    coordinates: [35.2327792, 31.7862238],
    imageUrl: 'https://enjoyjerusalem.org/sites/default/files/styles/main_photo_850_390/public/images/restaurants/philadelphia-restaurant-2.png?itok=5ZLUy5-p',
  },
  {
    slug: 'new-imperial-hotel-jerusalem', placeType: 'hotel', osmType: 'way', osmId: '290812336',
    name: { ar: '\u0641\u0646\u062f\u0642 \u0646\u064a\u0648 \u0625\u0645\u0628\u0631\u064a\u0627\u0644', en: 'New Imperial Hotel' },
    address: { ar: '\u0627\u0644\u0642\u062f\u0633 \u0627\u0644\u0634\u0631\u0642\u064a\u0629\u060c \u0627\u0644\u0642\u062f\u0633', en: 'East Jerusalem, Jerusalem' },
    coordinates: [35.2280601, 31.7768112], phone: '+972 2-628-2261', websiteUrl: 'https://www.newimperial.com/',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/New_Imperial_Hotel%2C_Jerusalem_095.jpg/2560px-New_Imperial_Hotel%2C_Jerusalem_095.jpg',
  },
  {
    slug: 'austrian-hospice-jerusalem', placeType: 'hotel', osmType: 'way', osmId: '52890125',
    name: { ar: '\u0627\u0644\u062a\u0643\u064a\u0629 \u0627\u0644\u0646\u0645\u0633\u0627\u0648\u064a\u0629 \u0644\u0644\u0639\u0627\u0626\u0644\u0629 \u0627\u0644\u0645\u0642\u062f\u0633\u0629', en: 'Austrian Hospice of the Holy Family' },
    address: { ar: '\u0637\u0631\u064a\u0642 \u0627\u0644\u0622\u0644\u0627\u0645 37\u060c \u0627\u0644\u0628\u0644\u062f\u0629 \u0627\u0644\u0642\u062f\u064a\u0645\u0629\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Via Dolorosa 37, Old City, Jerusalem' },
    coordinates: [35.2321353, 31.780323], websiteUrl: 'http://www.austrianhospice.com', amenities: ['Wi-Fi'], wheelchairFriendly: false,
    imageUrl: 'https://austrianhospice.com/og-image.jpg',
  },
  {
    slug: 'notre-dame-jerusalem-center', placeType: 'hotel', osmType: 'way', osmId: '1392245261',
    name: { ar: '\u0645\u0631\u0643\u0632 \u0646\u0648\u062a\u0631\u062f\u0627\u0645 \u0627\u0644\u0642\u062f\u0633', en: 'Notre Dame of Jerusalem Center' },
    address: { ar: '\u0645\u0648\u0631\u0627\u0634\u0627 3\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Morasha 3, Jerusalem' },
    coordinates: [35.2262629, 31.7801969], websiteUrl: 'https://www.notredamecenter.org/',
    imageUrl: 'https://www.206tours.com/cms/wp-content/uploads/2018/12/112375455-1024x683.jpg',
  },
  {
    slug: 'the-sephardic-house-jerusalem', placeType: 'hotel', osmType: 'node', osmId: '14049939785',
    name: { ar: '\u0628\u064a\u062a \u0627\u0644\u0633\u0641\u0627\u0631\u062f\u064a\u0645', en: 'The Sephardic House' },
    address: { ar: '\u0628\u0627\u062a\u064a \u0645\u062d\u0633\u064a\u0647 1\u060c \u0627\u0644\u0628\u0644\u062f\u0629 \u0627\u0644\u0642\u062f\u064a\u0645\u0629\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Batei Mahse 1, Old City, Jerusalem' },
    coordinates: [35.2316874, 31.7740487], phone: '+972-2-5696569', websiteUrl: 'https://www.sephardichouse.co.il/', amenities: ['Internet access'],
    imageUrl: 'https://www.sephardichouse.co.il/octopus/Upload/images/Pages/gallery-26.jpg',
  },
  {
    slug: 'saint-george-hotel-jerusalem', placeType: 'hotel', osmType: 'node', osmId: '2401155260',
    name: { ar: '\u0641\u0646\u062f\u0642 \u0633\u0627\u0646\u062a \u062c\u0648\u0631\u062c', en: 'Saint George Hotel' },
    address: { ar: '\u0634\u0627\u0631\u0639 \u0639\u0645\u0631 \u0628\u0646 \u0627\u0644\u0639\u0627\u0635\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Omar ibn al-As Street, Jerusalem' },
    coordinates: [35.2303353, 31.7858608],
    imageUrl: 'https://stgeorgehoteljerusalem.globres.website/cms/uploads/2019/04/Stgeorge_hotel_jerusalem_1554732535_47.jpg',
  },
  {
    slug: 'jerusalem-hotel-jerusalem', placeType: 'hotel', osmType: 'node', osmId: '710205517',
    name: { ar: '\u0641\u0646\u062f\u0642 \u0627\u0644\u062c\u064a\u0631\u0648\u0632\u0627\u0644\u064a\u0645', en: 'Jerusalem Hotel' },
    address: { ar: '\u0627\u0644\u0645\u0646\u0635\u0648\u0631\u064a\u0629 15\u060c \u0627\u0644\u0642\u062f\u0633', en: 'Al-Mansuriyah 15, Jerusalem' },
    coordinates: [35.2285995, 31.7844598], websiteUrl: 'https://jrshotel.com/', amenities: ['Wi-Fi'],
    imageUrl: 'https://jrshotel.com/wp-content/uploads/2024/10/group_84-1.webp',
  },
];

function sourceFor(entry) {
  const url = `https://www.openstreetmap.org/${entry.osmType}/${entry.osmId}`;
  return {
    key: `qudspath-hospitality-osm-${entry.slug}-v1`,
    title: `OpenStreetMap: ${entry.name.en}`,
    publisher: 'OpenStreetMap contributors',
    reference: `OpenStreetMap ${entry.osmType} ${entry.osmId} for ${entry.name.en}.`,
    url,
    accessedAt: verifiedAt,
    license: 'Open Database License (ODbL)',
    permission: 'Use with OpenStreetMap attribution',
    dataMode: 'verified',
  };
}

function descriptionFor(entry, language) {
  const restaurant = entry.placeType === 'restaurant';
  if (language === 'ar') {
    return restaurant
      ? `${entry.name.ar} \u0645\u0637\u0639\u0645 \u0645\u062f\u0631\u062c \u0641\u064a \u0628\u064a\u0627\u0646\u0627\u062a OpenStreetMap \u0641\u064a \u0627\u0644\u0642\u062f\u0633.`
      : `${entry.name.ar} \u0645\u0643\u0627\u0646 \u0625\u0642\u0627\u0645\u0629 \u0645\u062f\u0631\u062c \u0641\u064a \u0628\u064a\u0627\u0646\u0627\u062a OpenStreetMap \u0641\u064a \u0627\u0644\u0642\u062f\u0633.`;
  }
  return restaurant
    ? `${entry.name.en} is a restaurant mapped by OpenStreetMap in Jerusalem.`
    : `${entry.name.en} is an accommodation place mapped by OpenStreetMap in Jerusalem.`;
}

export const hospitalitySources = Object.freeze(entries.map(sourceFor));

export const hospitalityPlaces = Object.freeze(entries.map(entry => Object.freeze({
  slug: entry.slug,
  name: entry.name,
  description: { ar: descriptionFor(entry, 'ar'), en: descriptionFor(entry, 'en') },
  detailedDescription: {
    ar: `\u064a\u0639\u0631\u0636 \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0647\u0630\u0627 \u0627\u0644\u0645\u0643\u0627\u0646 \u0628\u0646\u0627\u0621\u064b \u0639\u0644\u0649 \u0627\u0644\u0633\u062c\u0644 \u0627\u0644\u0645\u0635\u062f\u0631\u064a. \u062a\u062d\u0642\u0642 \u0645\u0646 \u0623\u0648\u0642\u0627\u062a \u0627\u0644\u0639\u0645\u0644 \u0648\u0627\u0644\u062e\u062f\u0645\u0627\u062a \u0642\u0628\u0644 \u0627\u0644\u0632\u064a\u0627\u0631\u0629.`,
    en: 'This entry is shown from its sourced map record. Check current opening hours and services before visiting.',
  },
  imageUrl: entry.imageUrl,
  location: { type: 'Point', coordinates: entry.coordinates },
  placeType: entry.placeType,
  category: entry.placeType === 'restaurant' ? 'restaurant' : 'hotel',
  interests: entry.placeType === 'restaurant' ? ['food', 'culture'] : ['culture', 'walking'],
  visitMinutes: entry.placeType === 'restaurant' ? 45 : 10,
  routeOrder: null,
  costMinor: null,
  currency: null,
  openingHours: entry.openingHours || null,
  priceRange: null,
  rating: null,
  address: entry.address,
  phone: entry.phone || null,
  websiteUrl: entry.websiteUrl || null,
  bookingUrl: null,
  cuisineType: entry.cuisineType || null,
  amenities: entry.amenities || [],
  bestTime: entry.bestTime || [],
  timezone: 'Asia/Jerusalem',
  verifiedAt,
  isLocal: null,
  wheelchairFriendly: entry.wheelchairFriendly ?? null,
  stepFree: null,
  accessibilityStatus: 'unknown',
  accessibilityNotes: null,
  localImpact: false,
  localImpactCategory: null,
  localTip: null,
  sourceKeys: [`qudspath-hospitality-osm-${entry.slug}-v1`],
  published: true,
  archived: false,
  datasetVersion: HOSPITALITY_DATASET_VERSION,
  dataMode: 'verified',
})));

export const hospitalityEdges = Object.freeze([]);
