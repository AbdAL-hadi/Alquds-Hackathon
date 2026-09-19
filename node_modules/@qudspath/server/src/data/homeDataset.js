export const HOME_DATASET_VERSION = 'home-v1';

export const homeSources = Object.freeze([
  {
    key: 'qudspath-home-mahane-v1',
    title: 'Mahane Yehuda Market official visitor information',
    publisher: 'Mahane Yehuda Market',
    reference: 'Official market information and visitor context for the Mahane Yehuda market.',
    url: 'https://www.machane-yehuda.co.il/',
    accessedAt: new Date('2026-09-16T00:00:00.000Z'),
    license: 'Reference and attribution',
    permission: 'Reference and attribution',
    dataMode: 'verified',
  },
  {
    key: 'qudspath-home-dome-v1',
    title: 'Dome of the Rock reference',
    publisher: 'Encyclopaedia Britannica',
    reference: 'Reference entry for the Dome of the Rock and its historical setting.',
    url: 'https://www.britannica.com/topic/Dome-of-the-Rock',
    accessedAt: new Date('2026-09-16T00:00:00.000Z'),
    license: 'Reference and attribution',
    permission: 'Reference and attribution',
    dataMode: 'verified',
  },
]);

export const homePlaces = Object.freeze([
  {
    slug: 'mahane-yehuda-market',
    name: { ar: '\u0633\u0648\u0642 \u0645\u062d\u0627\u0646\u0647 \u064a\u0647\u0648\u062f\u0627', en: 'Mahane Yehuda Market' },
    description: {
      ar: '\u0633\u0648\u0642 \u062d\u064a\u0648\u064a \u064a\u062c\u0645\u0639 \u0627\u0644\u0628\u0627\u0626\u0639\u064a\u0646 \u0648\u0627\u0644\u0645\u062e\u0627\u0628\u0632 \u0648\u0627\u0644\u0645\u062a\u0627\u062c\u0631 \u0627\u0644\u0645\u062d\u0644\u064a\u0629 \u0641\u064a \u0627\u0644\u0642\u062f\u0633.',
      en: 'A lively Jerusalem market bringing together produce sellers, bakeries and local food makers.',
    },
    detailedDescription: {
      ar: '\u062a\u0634\u062a\u0647\u0631 \u0645\u062d\u0627\u0646\u0647 \u064a\u0647\u0648\u062f\u0627 \u0628\u0627\u0644\u0623\u0632\u0642\u0629 \u0627\u0644\u0645\u0645\u062a\u0644\u0626\u0629 \u0628\u0627\u0644\u062e\u0636\u0627\u0631 \u0648\u0627\u0644\u062a\u0648\u0627\u0628\u0644 \u0648\u0627\u0644\u0645\u0623\u0643\u0648\u0644\u0627\u062a. \u064a\u062a\u063a\u064a\u0631 \u0625\u064a\u0642\u0627\u0639 \u0627\u0644\u0633\u0648\u0642 \u062e\u0644\u0627\u0644 \u0627\u0644\u064a\u0648\u0645\u060c \u0648\u064a\u0641\u0636\u0644 \u0627\u0644\u0632\u0627\u0626\u0631 \u0627\u0644\u062a\u062c\u0648\u0644 \u0641\u064a \u0627\u0644\u0645\u0645\u0631\u0627\u062a \u0627\u0644\u0648\u0627\u0633\u0639\u0629 \u0644\u062a\u062c\u0646\u0628 \u0627\u0644\u0627\u0632\u062f\u062d\u0627\u0645.',
      en: 'Mahane Yehuda is known for lanes filled with produce, spices and prepared food. The pace changes throughout the day, so wider lanes are more comfortable when the market is busy.',
    },
    localTip: { ar: '\u0632\u0631 \u0627\u0644\u0633\u0648\u0642 \u0641\u064a \u0627\u0644\u0635\u0628\u0627\u062d \u0644\u0645\u0634\u0627\u0647\u062f\u0629 \u0627\u0644\u0628\u0636\u0627\u0626\u0639 \u0627\u0644\u0637\u0627\u0632\u062c\u0629.', en: 'Visit in the morning for the freshest produce and a calmer walk.' },
    location: { type: 'Point', coordinates: [35.2122, 31.7858] },
    category: 'market',
    interests: ['walking', 'culture', 'food', 'history', 'markets'],
    bestTime: ['morning'],
    visitMinutes: 25,
    routeOrder: null,
    sourceKeys: ['qudspath-home-mahane-v1'],
    imageUrl: 'https://images.unsplash.com/photo-1506972905718-359e73c4c49a?w=900&h=680&fit=crop&auto=format',
    audioGuide: { title: 'Mahane Yehuda market soundscape', durationSeconds: 82 },
  },
  {
    slug: 'dome-of-the-rock',
    name: { ar: '\u0642\u0628\u0629 \u0627\u0644\u0635\u062e\u0631\u0629', en: 'Dome of the Rock' },
    description: {
      ar: '\u0645\u0639\u0644\u0645 \u0625\u0633\u0644\u0627\u0645\u064a \u0628\u0627\u0631\u0632 \u0641\u064a \u0645\u062c\u0645\u0639 \u0627\u0644\u062d\u0631\u0645 \u0627\u0644\u0634\u0631\u064a\u0641 \u0641\u064a \u0627\u0644\u0628\u0644\u062f\u0629 \u0627\u0644\u0642\u062f\u064a\u0645\u0629.',
      en: 'A landmark of Islamic architecture within the Haram al-Sharif compound in Jerusalem’s Old City.',
    },
    detailedDescription: {
      ar: '\u062a\u0642\u0639 \u0642\u0628\u0629 \u0627\u0644\u0635\u062e\u0631\u0629 \u0641\u064a \u0642\u0644\u0628 \u0627\u0644\u062d\u0631\u0645 \u0627\u0644\u0634\u0631\u064a\u0641 \u0648\u062a\u0645\u062a\u0627\u0632 \u0628\u0642\u0628\u062a\u0647\u0627 \u0627\u0644\u0645\u0630\u0647\u0628\u0629 \u0648\u0632\u062e\u0627\u0631\u0641\u0647\u0627. \u062a\u062e\u0636\u0639 \u0627\u0644\u0632\u064a\u0627\u0631\u0629 \u0644\u062a\u0639\u0644\u064a\u0645\u0627\u062a \u0627\u0644\u0645\u0648\u0642\u0639 \u0648\u0623\u0648\u0642\u0627\u062a \u0627\u0644\u0635\u0644\u0627\u0629\u060c \u0648\u0642\u062f \u062a\u062a\u063a\u064a\u0631 \u062a\u0631\u062a\u064a\u0628\u0627\u062a \u0627\u0644\u062f\u062e\u0648\u0644.',
      en: 'The Dome of the Rock stands at the heart of the Haram al-Sharif and is distinguished by its gilded dome and rich decorative program. Visitors should follow site guidance and prayer-time arrangements, which may change.',
    },
    localTip: { ar: '\u062a\u062d\u0642\u0642 \u0645\u0646 \u062a\u0639\u0644\u064a\u0645\u0627\u062a \u0627\u0644\u062f\u062e\u0648\u0644 \u0642\u0628\u0644 \u0627\u0644\u062a\u0648\u062c\u0647 \u0625\u0644\u0649 \u0627\u0644\u0645\u0648\u0642\u0639.', en: 'Check current visitor guidance before heading to the compound.' },
    location: { type: 'Point', coordinates: [35.2354, 31.7780] },
    category: 'religious',
    interests: ['walking', 'culture', 'history', 'spirituality', 'architecture', 'islamic'],
    visitMinutes: 30,
    routeOrder: null,
    sourceKeys: ['qudspath-home-dome-v1'],
    imageUrl: 'https://images.unsplash.com/photo-1529079875474-0a66a1f176d0?w=900&h=680&fit=crop&auto=format',
    audioGuide: { title: 'Dome of the Rock architectural guide', durationSeconds: 96 },
  },
].map(place => Object.freeze({
  ...place,
  costMinor: null,
  currency: null,
  openingHours: null,
  timezone: 'Asia/Jerusalem',
  verifiedAt: new Date('2026-09-16T00:00:00.000Z'),
  isLocal: null,
  wheelchairFriendly: null,
  stepFree: null,
  accessibilityNotes: 'Access conditions are not fully verified and can change on site.',
  localImpact: false,
  localImpactCategory: null,
  published: true,
  datasetVersion: HOME_DATASET_VERSION,
  dataMode: 'verified',
})));

export const homeEdges = Object.freeze([]);
