import { DEMO_DATASET_VERSION } from '../models/constants.js';

export const demoSource = Object.freeze({
  key: 'qudspath-demo-source-v1',
  title: 'QudsPath demonstration dataset',
  publisher: 'QudsPath development team',
  reference: 'Synthetic fixture for software testing; not a verified historical source.',
  url: null,
  accessedAt: new Date('2026-09-11T00:00:00.000Z'),
  license: 'Development use only',
  permission: 'Demo data only',
  dataMode: 'demo',
});

export const demoPlaces = Object.freeze([
  {
    slug: 'demo-damascus-gate',
    name: { ar: 'محطة باب العامود التجريبية', en: 'Demo Damascus Gate Stop' },
    description: { ar: 'محطة تجريبية لعرض نقطة بداية محتملة داخل التطبيق، وليست وصفًا تاريخيًا موثقًا.', en: 'A demo stop showing a possible app starting point; this is not verified historical content.' },
    location: { type: 'Point', coordinates: [35.23028, 31.78153] },
    category: 'landmark', interests: ['walking', 'architecture'], visitMinutes: 15,
    wheelchairFriendly: true, stepFree: true, accessibilityNotes: 'Demo accessibility note: broad entry area represented for testing.',
    localImpact: false,
  },
  {
    slug: 'demo-market-lane',
    name: { ar: 'محطة السوق التجريبية', en: 'Demo Market Stop' },
    description: { ar: 'بيانات عرض توضح محطة مرتبطة باهتمامي المشي والثقافة دون ادعاءات واقعية.', en: 'Demo data for a walking and culture stop, without factual claims.' },
    location: { type: 'Point', coordinates: [35.23118, 31.77992] },
    category: 'market', interests: ['walking', 'culture', 'food'], visitMinutes: 20,
    wheelchairFriendly: false, stepFree: false, accessibilityNotes: 'Demo accessibility note: market lanes may include narrow or uneven sections.',
    localImpact: true, localImpactCategory: 'market',
    localTip: { ar: '\u0645\u062d\u0637\u0629 \u062a\u062c\u0631\u064a\u0628\u064a\u0629 \u062a\u0645\u062b\u0644 \u062f\u0639\u0645 \u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0627\u0644\u0645\u062d\u0644\u064a\u0629.', en: 'Demo local tip: notice how market visits can support local vendors.' },
  },
  {
    slug: 'demo-heritage-courtyard',
    name: { ar: 'محطة الساحة التراثية التجريبية', en: 'Demo Heritage Courtyard Stop' },
    description: { ar: 'نص تجريبي لاختبار عرض المحتوى العربي وربطه بالمصدر التجريبي.', en: 'Demo copy used to test Arabic content and source linking.' },
    location: { type: 'Point', coordinates: [35.23204, 31.77865] },
    category: 'museum', interests: ['history', 'culture'], visitMinutes: 25,
    wheelchairFriendly: true, stepFree: true, accessibilityNotes: 'Demo accessibility note: courtyard route is represented as step-free.',
    localImpact: true, localImpactCategory: 'heritage',
    localTip: { ar: '\u0645\u062d\u0637\u0629 \u062a\u0631\u0627\u062b\u064a\u0629 \u062a\u062c\u0631\u064a\u0628\u064a\u0629 \u062a\u0631\u0628\u0637 \u0627\u0644\u0632\u064a\u0627\u0631\u0629 \u0628\u0627\u0644\u0630\u0627\u0643\u0631\u0629 \u0627\u0644\u0645\u062d\u0644\u064a\u0629.', en: 'Demo local tip: heritage stops help keep local memory visible.' },
  },
  {
    slug: 'demo-reflection-stop',
    name: { ar: 'محطة التأمل التجريبية', en: 'Demo Reflection Stop' },
    description: { ar: 'محطة اصطناعية لاختبار تصنيف الاهتمامات، وليست توصية تشغيلية أو معلومة موثقة.', en: 'A synthetic stop for interest filtering, not operational advice or verified information.' },
    location: { type: 'Point', coordinates: [35.23315, 31.77763] },
    category: 'religious', interests: ['spirituality', 'architecture'], visitMinutes: 20,
    wheelchairFriendly: null, stepFree: null, accessibilityNotes: null,
    localImpact: true, localImpactCategory: 'culture',
    localTip: { ar: '\u0627\u062d\u062a\u0631\u0645 \u0647\u062f\u0648\u0621 \u0627\u0644\u0645\u0643\u0627\u0646 \u0648\u0625\u064a\u0642\u0627\u0639 \u0627\u0644\u0645\u062c\u062a\u0645\u0639 \u0627\u0644\u0645\u062d\u0644\u064a.', en: 'Demo local tip: respect the quiet rhythm of local community spaces.' },
  },
  {
    slug: 'demo-viewpoint',
    name: { ar: 'محطة الإطلالة التجريبية', en: 'Demo Viewpoint Stop' },
    description: { ar: 'نهاية تجريبية للمسار لاختبار الترتيب والربط بين المحطات.', en: 'A demo route endpoint used to test ordering and connectivity.' },
    location: { type: 'Point', coordinates: [35.23413, 31.77674] },
    category: 'viewpoint', interests: ['photography', 'walking'], visitMinutes: 15,
    wheelchairFriendly: false, stepFree: false, accessibilityNotes: 'Demo accessibility note: viewpoint route may include slopes.',
    localImpact: false,
  },
].map(place => Object.freeze({
  ...place,
  costMinor: null,
  currency: null,
  openingHours: null,
  timezone: 'Asia/Jerusalem',
  verifiedAt: null,
  isLocal: null,
  localImpactCategory: place.localImpactCategory ?? null,
  localTip: place.localTip ?? null,
  published: true,
  datasetVersion: DEMO_DATASET_VERSION,
  dataMode: 'demo',
})));

export const demoEdges = Object.freeze([
  { key: 'demo-edge-01-02', from: 0, to: 1, walkMinutes: 4, distanceMeters: 260 },
  { key: 'demo-edge-02-03', from: 1, to: 2, walkMinutes: 3, distanceMeters: 190 },
  { key: 'demo-edge-03-04', from: 2, to: 3, walkMinutes: 3, distanceMeters: 210 },
  { key: 'demo-edge-04-05', from: 3, to: 4, walkMinutes: 3, distanceMeters: 180 },
]);

export { DEMO_DATASET_VERSION };
