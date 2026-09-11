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
  },
  {
    slug: 'demo-market-lane',
    name: { ar: 'محطة السوق التجريبية', en: 'Demo Market Stop' },
    description: { ar: 'بيانات عرض توضح محطة مرتبطة باهتمامي المشي والثقافة دون ادعاءات واقعية.', en: 'Demo data for a walking and culture stop, without factual claims.' },
    location: { type: 'Point', coordinates: [35.23118, 31.77992] },
    category: 'market', interests: ['walking', 'culture', 'food'], visitMinutes: 20,
  },
  {
    slug: 'demo-heritage-courtyard',
    name: { ar: 'محطة الساحة التراثية التجريبية', en: 'Demo Heritage Courtyard Stop' },
    description: { ar: 'نص تجريبي لاختبار عرض المحتوى العربي وربطه بالمصدر التجريبي.', en: 'Demo copy used to test Arabic content and source linking.' },
    location: { type: 'Point', coordinates: [35.23204, 31.77865] },
    category: 'museum', interests: ['history', 'culture'], visitMinutes: 25,
  },
  {
    slug: 'demo-reflection-stop',
    name: { ar: 'محطة التأمل التجريبية', en: 'Demo Reflection Stop' },
    description: { ar: 'محطة اصطناعية لاختبار تصنيف الاهتمامات، وليست توصية تشغيلية أو معلومة موثقة.', en: 'A synthetic stop for interest filtering, not operational advice or verified information.' },
    location: { type: 'Point', coordinates: [35.23315, 31.77763] },
    category: 'religious', interests: ['spirituality', 'architecture'], visitMinutes: 20,
  },
  {
    slug: 'demo-viewpoint',
    name: { ar: 'محطة الإطلالة التجريبية', en: 'Demo Viewpoint Stop' },
    description: { ar: 'نهاية تجريبية للمسار لاختبار الترتيب والربط بين المحطات.', en: 'A demo route endpoint used to test ordering and connectivity.' },
    location: { type: 'Point', coordinates: [35.23413, 31.77674] },
    category: 'viewpoint', interests: ['photography', 'walking'], visitMinutes: 15,
  },
].map(place => Object.freeze({
  ...place,
  costMinor: null,
  currency: null,
  openingHours: null,
  timezone: 'Asia/Jerusalem',
  verifiedAt: null,
  isLocal: null,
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
