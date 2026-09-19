import { useState } from 'react';
import { loginUser, registerUser } from './authApi.js';
import { getAuthErrorMessage } from './authErrors.js';
import { GUEST_SESSION_ID } from './session.js';

export default function AccountAccessScreen({ onAuthenticated, initialMode = 'login', onCancel }) {
  const [mode, setMode] = useState(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const response = mode === 'login'
        ? await loginUser({ email, password })
        : await registerUser({ displayName, email, password, sessionId: GUEST_SESSION_ID });
      await onAuthenticated?.(response.data);
    } catch (error) {
      setError(getAuthErrorMessage(error, mode));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="account-access" aria-labelledby="account-access-title" dir="rtl">
      <header className="account-access__header">
        {onCancel && <button type="button" className="profile-close-button pressable" onClick={onCancel} aria-label="Close">×</button>}
        <p className="stop-label">QudsPath</p>
        <h1 id="account-access-title">{mode === 'login' ? 'مرحبًا بعودتك' : 'إنشاء حساب'}</h1>
        <p>{mode === 'login' ? 'سجّل الدخول لاستعادة رحلاتك وجوازك.' : 'احفظ رحلاتك وإنجازاتك على هذا الجهاز.'}</p>
      </header>

      <div className="account-access__switcher" role="tablist" aria-label="Account access">
        <button type="button" className="pressable" role="tab" aria-selected={mode === 'login'} onClick={() => { setMode('login'); setError(''); }}>تسجيل الدخول</button>
        <button type="button" className="pressable" role="tab" aria-selected={mode === 'register'} onClick={() => { setMode('register'); setError(''); }}>حساب جديد</button>
      </div>

      <form className="account-access__form" onSubmit={submit}>
        {mode === 'register' && (
          <label>
            الاسم
            <input value={displayName} onChange={event => setDisplayName(event.target.value)} autoComplete="name" required minLength="2" maxLength="80" />
          </label>
        )}
        <label>
          البريد الإلكتروني
          <input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required />
        </label>
        <label>
          كلمة المرور
          <input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength="8" maxLength="128" />
        </label>
        {error && <p className="account-access__error" role="alert">{error}</p>}
        <button type="submit" className="builder-continue builder-continue--final pressable" disabled={submitting}>
          {submitting ? 'جارٍ التنفيذ...' : mode === 'login' ? 'تسجيل الدخول' : 'إنشاء الحساب'}
        </button>
      </form>
    </section>
  );
}
