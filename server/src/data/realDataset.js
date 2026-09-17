export const REAL_DATASET_VERSION = 'real-v1';

export const realSources = Object.freeze([
  {
    key: 'qudspath-real-osm-v1',
    title: 'OpenStreetMap place coordinates',
    publisher: 'OpenStreetMap contributors',
    reference: 'OpenStreetMap features and map coordinates for the five Old City locations.',
    url: 'https://www.openstreetmap.org/',
    accessedAt: new Date('2026-09-16T00:00:00.000Z'),
    license: 'Open Database License (ODbL)',
    permission: 'Use with OpenStreetMap attribution',
    dataMode: 'verified',
  },
  {
    key: 'qudspath-real-unesco-v1',
    title: 'Old City of Jerusalem and its Walls',
    publisher: 'UNESCO World Heritage Centre',
    reference: 'World Heritage Centre entry 148 for the Old City of Jerusalem and its Walls.',
    url: 'https://whc.unesco.org/en/list/148',
    accessedAt: new Date('2026-09-16T00:00:00.000Z'),
    license: 'UNESCO site terms',
    permission: 'Reference and attribution',
    dataMode: 'verified',
  },
  {
    key: 'qudspath-real-visitpalestine-v1',
    title: 'Jerusalem Old City visitor information',
    publisher: 'Visit Palestine',
    reference: 'Visitor-oriented context for Old City souqs, sacred sites and walking routes.',
    url: 'https://visitpalestine.ps/destinations/jerusalem-2/jerusalem-old-city-landing/',
    accessedAt: new Date('2026-09-16T00:00:00.000Z'),
    license: 'Reference and attribution',
    permission: 'Reference and attribution',
    dataMode: 'verified',
  },
  {
    key: 'qudspath-real-custodia-v1',
    title: 'Church of the Holy Sepulchre',
    publisher: 'Custodia Terrae Sanctae',
    reference: 'Sanctuary information for the Church of the Holy Sepulchre.',
    url: 'https://www.custodia.org/en/sanctuaries/jerusalem-holy-sepulchre',
    accessedAt: new Date('2026-09-16T00:00:00.000Z'),
    license: 'Reference and attribution',
    permission: 'Reference and attribution',
    dataMode: 'verified',
  },
]);

const osm = 'qudspath-real-osm-v1';
const unesco = 'qudspath-real-unesco-v1';
const visitPalestine = 'qudspath-real-visitpalestine-v1';
const custodia = 'qudspath-real-custodia-v1';

export const realPlaces = Object.freeze([
  {
    slug: 'damascus-gate-bab-al-amud',
    name: { ar: 'باب العامود', en: 'Damascus Gate / Bab al-Amud' },
    description: {
      ar: 'بوابة تاريخية في الجدار الشمالي للبلدة القديمة في القدس.',
      en: 'A historic gate in the northern wall of Jerusalem’s Old City.',
    },
    detailedDescription: {
      ar: 'باب العامود هو أحد المعالم المعروفة في سور البلدة القديمة، ويقع عند مدخل المنطقة من جهة الشمال. تُعرض هذه المحطة بوصفها نقطة عبور ومشاهدة عامة؛ وقد تختلف ظروف الدخول وحركة السوق بحسب الوقت.',
      en: 'Damascus Gate is a prominent landmark in the walls of Jerusalem’s Old City and marks a northern approach to the walled area. This stop is presented as a public passage and observation point; access and market conditions can vary by time.',
    },
    location: { type: 'Point', coordinates: [35.23035, 31.78168] },
    category: 'landmark',
    interests: ['walking', 'culture', 'history', 'architecture', 'landmark'],
    visitMinutes: 15,
    routeOrder: 1,
    sourceKeys: [osm, unesco],
  },
  {
    slug: 'souq-al-qattanin-cotton-merchants-market',
    name: { ar: 'سوق القطانين', en: 'Souq al-Qattanin / Cotton Merchants’ Market' },
    description: {
      ar: 'سوق مغطى في البلدة القديمة يرتبط ببوابة القطانين وممرات الحرم الشريف.',
      en: 'A covered market in the Old City associated with Cotton Merchants’ Gate and the Haram al-Sharif approaches.',
    },
    detailedDescription: {
      ar: 'سوق القطانين ممر تجاري مسقوف في الحي الإسلامي من البلدة القديمة. يمر المسار بمحاذاة مبانٍ وممرات تاريخية، وتبقى المنطقة سوقًا حيًا؛ لذلك قد تتغير كثافة الحركة وأوقات عمل المتاجر.',
      en: 'Souq al-Qattanin is a covered commercial passage in the Muslim Quarter of the Old City. The route passes historic buildings and lanes, while the area remains a living market whose activity and shop hours can change.',
    },
    location: { type: 'Point', coordinates: [35.23380, 31.77799] },
    category: 'market',
    interests: ['walking', 'culture', 'food', 'history', 'markets', 'crafts', 'islamic'],
    visitMinutes: 20,
    routeOrder: 2,
    sourceKeys: [osm, visitPalestine, unesco],
  },
  {
    slug: 'al-aqsa-mosque-al-haram-al-sharif',
    name: { ar: 'المسجد الأقصى / الحرم الشريف', en: 'Al-Aqsa Mosque / Al-Haram al-Sharif' },
    description: {
      ar: 'موقع عبادة إسلامي بارز داخل البلدة القديمة في القدس.',
      en: 'A prominent Islamic worship site within Jerusalem’s Old City.',
    },
    detailedDescription: {
      ar: 'المسجد الأقصى جزء من مجمع الحرم الشريف، وهو من المواقع الدينية والثقافية البارزة في البلدة القديمة. ينبغي احترام أوقات الصلاة وتعليمات الموقع واللباس عند الزيارة، وقد تتغير ترتيبات الدخول.',
      en: 'Al-Aqsa Mosque is part of the Haram al-Sharif compound and is one of the Old City’s prominent religious and cultural sites. Visitors should respect prayer times, site guidance and dress expectations, as entry arrangements can change.',
    },
    location: { type: 'Point', coordinates: [35.23580, 31.77630] },
    category: 'religious',
    interests: ['walking', 'culture', 'history', 'spirituality', 'architecture', 'islamic'],
    visitMinutes: 25,
    routeOrder: 3,
    sourceKeys: [osm, unesco, visitPalestine],
  },
  {
    slug: 'via-dolorosa-jerusalem',
    name: { ar: 'طريق الآلام', en: 'Via Dolorosa' },
    description: {
      ar: 'مسار تاريخي في البلدة القديمة يرتبط تقليديًا بمسيرة آلام المسيح.',
      en: 'A historic Old City route traditionally associated with the Passion of Christ.',
    },
    detailedDescription: {
      ar: 'طريق الآلام مسار يمر في أزقة البلدة القديمة. ووفقًا للتقليد المسيحي، يرتبط المسار بمراحل آلام المسيح، وتختلف تفاصيل المحطات المعروضة بين التقاليد والمرشدين. هذه المحطة لا تفترض تفسيرًا دينيًا واحدًا.',
      en: 'Via Dolorosa is a route through the Old City lanes. According to Christian tradition, it is associated with stages of the Passion of Christ, while the presentation of individual stations varies across traditions and guides. This stop does not assert a single religious interpretation.',
    },
    location: { type: 'Point', coordinates: [35.23150, 31.78080] },
    category: 'religious',
    interests: ['walking', 'culture', 'history', 'spirituality', 'christian'],
    visitMinutes: 20,
    routeOrder: 4,
    sourceKeys: [osm, unesco, visitPalestine],
    imageUrl: 'https://images.unsplash.com/photo-1677750844105-446e04b84dad?w=900&h=680&fit=crop&auto=format',
    audioGuide: { title: 'Via Dolorosa walking guide', durationSeconds: 78 },
  },
  {
    slug: 'church-of-the-holy-sepulchre',
    name: { ar: 'كنيسة القيامة', en: 'Church of the Holy Sepulchre' },
    description: {
      ar: 'كنيسة تاريخية في الحي المسيحي داخل البلدة القديمة في القدس.',
      en: 'A historic church in Jerusalem’s Christian Quarter within the Old City.',
    },
    detailedDescription: {
      ar: 'كنيسة القيامة من أبرز المعالم المسيحية في البلدة القديمة. ووفقًا للتقليد المسيحي، يرتبط الموقع بصلب المسيح ودفنه وقيامته. قد تتغير أوقات الزيارة وقيود الدخول؛ يُرجى اتباع تعليمات القائمين على المكان.',
      en: 'The Church of the Holy Sepulchre is one of the Old City’s major Christian landmarks. According to Christian tradition, the site is associated with the crucifixion, burial and resurrection of Christ. Visiting hours and access rules can change, so follow the custodians’ guidance.',
    },
    location: { type: 'Point', coordinates: [35.22960, 31.77840] },
    category: 'religious',
    interests: ['walking', 'culture', 'history', 'spirituality', 'architecture', 'christian'],
    visitMinutes: 25,
    routeOrder: 5,
    sourceKeys: [osm, unesco, custodia],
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
  localTip: null,
  published: true,
  datasetVersion: REAL_DATASET_VERSION,
  dataMode: 'verified',
})));

export const realEdges = Object.freeze([
  { key: 'real-edge-01-02', from: 0, to: 1, walkMinutes: 8, distanceMeters: 650 },
  { key: 'real-edge-02-03', from: 1, to: 2, walkMinutes: 5, distanceMeters: 420 },
  { key: 'real-edge-03-04', from: 2, to: 3, walkMinutes: 10, distanceMeters: 800 },
  { key: 'real-edge-04-05', from: 3, to: 4, walkMinutes: 7, distanceMeters: 550 },
]);
