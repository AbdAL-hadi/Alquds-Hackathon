const LOGIN_ERROR = 'تعذر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.';
const REGISTER_ERROR = 'تعذر إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.';
const DATABASE_ERROR = 'تعذر الوصول إلى قاعدة البيانات. شغّل MongoDB ثم أعد المحاولة.';
const EMAIL_EXISTS_ERROR = 'هذا البريد الإلكتروني مسجل مسبقًا. جرّب تسجيل الدخول.';
const INPUT_ERROR = 'تحقق من الاسم والبريد الإلكتروني وكلمة المرور (8 أحرف على الأقل).';
const AUTH_UNAVAILABLE_ERROR = 'خدمة الحسابات غير متاحة حاليًا. أعد المحاولة بعد تشغيل الخادم.';

export function getAuthErrorMessage(error, mode = 'login') {
  const code = error?.data?.error?.code || error?.code;
  if (code === 'DATABASE_UNAVAILABLE') return DATABASE_ERROR;
  if (code === 'EMAIL_ALREADY_REGISTERED' || error?.status === 409) return EMAIL_EXISTS_ERROR;
  if (code === 'INVALID_AUTH_INPUT' || error?.status === 400) return INPUT_ERROR;
  if (code === 'AUTH_UNAVAILABLE') return AUTH_UNAVAILABLE_ERROR;
  return mode === 'login' ? LOGIN_ERROR : REGISTER_ERROR;
}

