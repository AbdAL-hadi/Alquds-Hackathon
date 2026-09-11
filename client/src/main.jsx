import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { apiClient, isHealthResponse } from './apiClient.js';
import './styles.css';

function App() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ loading: true, health: null, message: '', checked: null });

  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, health: null, message: '', checked: null });
    async function check() {
      let health = null;
      let message = '';
      try {
        health = await apiClient('/health', { signal: controller.signal });
        if (!isHealthResponse(health) || health.status !== 'ready') {
          health = null;
          throw new Error('استجابة الخادم غير متوقعة. أعد المحاولة.');
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error.status === 503 && isHealthResponse(error.data) && error.data.database === 'down') {
          health = error.data;
          message = 'الخادم يعمل، لكن قاعدة البيانات غير متاحة الآن. شغّل MongoDB أو تحقق من إعداد اتصالها ثم أعد المحاولة.';
        } else {
          message = error.message;
        }
      }
      if (!controller.signal.aborted) setState({ loading: false, health, message, checked: new Date() });
    }
    void check();
    return () => controller.abort();
  }, [attempt]);

  const { loading, health, message, checked } = state;
  return (
    <div className="page">
      <header><a className="brand" href="/" aria-label="QudsPath الرئيسية"><span className="brand-mark" aria-hidden="true">ق</span><span lang="en" dir="ltr">QudsPath</span></a><span className="phase">البداية · S0</span></header>
      <main>
        <section className="intro">
          <p className="eyebrow">لكل درب حكاية</p>
          <h1>دربك إلى <span>القدس.</span></h1>
          <p className="lead">مرشدك الشخصي لاكتشاف المدينة، خطوة بخطوة.<br />هنا نضع الأساس لرحلات تحمل قصص المكان.</p>
          <div className="arch" aria-hidden="true"><div className="arch-inner"><span>القدس</span><small>حكاية تستحق أن تُروى</small></div></div>
        </section>
        <section className="connection" aria-labelledby="connection-title" aria-busy={loading}>
          <p className="eyebrow">جاهزية المنصة</p>
          <h2 id="connection-title">نبدأ باتصال موثوق</h2>
          <p className="muted">نتحقق من الخادم وقاعدة البيانات عند فتح الصفحة، ويمكنك تحديث الحالة في أي وقت.</p>
          <div role="status" aria-live="polite">
            <div className="status-row"><span>الخادم</span><strong className={loading ? 'pending' : health ? 'good' : 'bad'}>{loading ? 'جارٍ التحقق…' : health ? 'متصل' : 'تعذّر الاتصال'}</strong></div>
            <div className="status-row"><span>قاعدة البيانات</span><strong className={loading ? 'pending' : health?.database === 'up' ? 'good' : 'bad'}>{loading ? 'جارٍ التحقق…' : health?.database === 'up' ? 'متصلة' : health ? 'غير متاحة' : 'لم يمكن التحقق'}</strong></div>
            {message && <p className="notice error">{message}</p>}
            {!loading && health?.status === 'ready' && <p className="notice success">الاتصال جاهز. أساس رحلتنا يعمل بنجاح.</p>}
            {loading && <p className="notice">جارٍ التحقق من الاتصال الفعلي…</p>}
          </div>
          <button type="button" disabled={loading} onClick={() => setAttempt(value => value + 1)}>{loading ? 'جارٍ التحقق…' : 'إعادة المحاولة'}</button>
          <p className="timestamp">{checked ? `آخر تحقق: ${checked.toLocaleTimeString('ar-PS')} — الحالة وقت التحقق` : 'قد يستغرق التحقق بضع ثوانٍ'}</p>
        </section>
      </main>
      <footer><span>QudsPath · مرشدك إلى المدينة</span><span>المرحلة التأسيسية</span></footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
