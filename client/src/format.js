export const SESSION_ID = 'local-demo-session';

export const categories = [
  ['landmark', 'معلم', 'Landmark'],
  ['market', 'سوق', 'Market'],
  ['religious', 'ديني', 'Religious'],
  ['museum', 'متحف', 'Museum'],
  ['viewpoint', 'إطلالة', 'Viewpoint'],
];

export const interests = [
  ['walking', 'مشي', 'Walking'],
  ['history', 'تاريخ', 'History'],
  ['architecture', 'عمارة', 'Architecture'],
  ['culture', 'ثقافة', 'Culture'],
  ['food', 'طعام', 'Food'],
  ['spirituality', 'روحانية', 'Spirituality'],
  ['photography', 'تصوير', 'Photography'],
];

export const accessibilityOptions = [
  ['wheelchair', 'مناسب للكراسي المتحركة', 'Wheelchair friendly'],
  ['step_free', 'مسار بلا درجات', 'Step-free route'],
];

export const paceOptions = [
  ['relaxed', 'هادئ', 'Relaxed'],
  ['balanced', 'متوازن', 'Balanced'],
  ['intensive', 'مكثف', 'Intensive'],
];

export const statusLabels = {
  planned: 'مخططة',
  active: 'نشطة',
  completed: 'مكتملة',
  archived: 'مؤرشفة',
  preview: 'معاينة',
};

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function localName(value, language = 'ar') {
  if (!value) return 'غير معروف';
  return value[language] || value.ar || value.en || 'غير معروف';
}

export function optionalText(value, fallback = 'غير متاح') {
  if (value === null || value === undefined || value === '') return fallback;
  return String(value);
}

export function money(minor, currency = 'ILS') {
  if (minor === null || minor === undefined) return 'غير معروف';
  return `${Math.round(Number(minor) / 100)} ${currency || ''}`.trim();
}

export function minutes(value = 0) {
  const total = Number(value) || 0;
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (!hours) return `${mins} دقيقة`;
  return mins ? `${hours} ساعة ${mins} دقيقة` : `${hours} ساعة`;
}

export function dateText(value) {
  return value ? new Date(value).toLocaleDateString('ar-PS') : 'غير معروف';
}

export function toggle(list, value) {
  return list.includes(value) ? list.filter(item => item !== value) : [...list, value];
}

export function errorMessage(error) {
  if (error?.data?.error?.code === 'ADMIN_TOKEN_REQUIRED') return 'رمز الإدارة مطلوب لتنفيذ هذا الإجراء.';
  return error?.data?.error?.message || error?.message || 'تعذر إكمال الطلب.';
}
