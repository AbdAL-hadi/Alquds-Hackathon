import { useEffect, useRef, useState } from 'react';
import { analyzeFairPriceImage, validateFairPriceImage } from './fairPriceApi.js';

const STATE = Object.freeze({
  CAPTURE: 'capture',
  PREVIEW: 'preview',
  ANALYZING: 'analyzing',
  RESULT: 'result',
  ERROR: 'error',
});

function copy(language) {
  return language === 'ar'
    ? {
      title: 'فحص السعر العادل',
      captureTitle: 'صوّر المنتج أو غلافه',
      captureText: 'سنعرّف المنتج فقط ثم نطابقه مع بيانات الأسعار المحلية المتاحة.',
      choose: 'اختيار أو التقاط صورة',
      analyze: 'تحليل المنتج',
      analyzing: 'جاري التحليل...',
      another: 'اختيار صورة أخرى',
      retry: 'حاول مرة أخرى',
      failed: 'تعذّر تحليل المنتج',
      typical: 'السعر المعتاد',
      recognition: 'ثقة التعرّف',
      priceMatch: 'نوع مطابقة السعر',
      exact: 'تطابق منتج دقيق',
      approximate: 'تطابق تقريبي',
      category: 'تقدير حسب الفئة',
      similar: 'تقدير بناءً على منتجات مشابهة',
      unavailable: 'لا تتوفر لدينا بيانات سعر كافية حاليًا',
      scanAgain: 'تصوير منتج آخر',
      back: 'رجوع',
      privacy: 'تُستخدم الصورة للتحليل فقط ولا تُنشر أو تُحفظ كمنشور.',
      disclaimer: 'قد تختلف الأسعار بين المتاجر والمناطق السياحية.',
    }
    : {
      title: 'Fair Price Check',
      captureTitle: 'Capture a product or its package',
      captureText: 'We identify the product only, then compare it with available local price data.',
      choose: 'Choose or Capture Photo',
      analyze: 'Analyze Product',
      analyzing: 'Analyzing...',
      another: 'Choose Another',
      retry: 'Try Again',
      failed: 'Analysis failed',
      typical: 'Typical Price',
      recognition: 'Recognition confidence',
      priceMatch: 'Price match',
      exact: 'Exact product',
      approximate: 'Approximate match',
      category: 'Category estimate',
      similar: 'Estimated from similar products.',
      unavailable: 'We do not have enough price data yet',
      scanAgain: 'Scan another product',
      back: 'Back',
      privacy: 'This image is used only for analysis. It is not posted or stored as a feed upload.',
      disclaimer: 'Prices may vary between shops and tourist areas.',
    };
}

function friendlyLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function confidenceLabel(value, language) {
  if (Number(value) >= 0.78) return language === 'ar' ? 'مرتفعة' : 'High';
  if (Number(value) >= 0.42) return language === 'ar' ? 'متوسطة' : 'Medium';
  return language === 'ar' ? 'منخفضة' : 'Low';
}

function matchLabel(matchType, text) {
  if (matchType === 'exact_product') return text.exact;
  if (matchType === 'approximate_product') return text.approximate;
  return text.category;
}

function productTitle(result, language) {
  const product = result?.matchedProduct;
  if (product) return language === 'ar' ? product.nameAr || product.nameEn : product.nameEn || product.nameAr;
  return result?.recognition?.productName || result?.recognition?.genericDescription || friendlyLabel(result?.recognition?.subcategory || result?.recognition?.category);
}

export default function FairPriceScanner({ open, preferredLanguage = 'en', onBack, onClose }) {
  const [state, setState] = useState(STATE.CAPTURE);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const language = preferredLanguage === 'ar' ? 'ar' : 'en';
  const text = copy(language);

  useEffect(() => () => {
    abortRef.current?.abort();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    if (!open) return;
    setState(STATE.CAPTURE);
    setResult(null);
    setError('');
  }, [open]);

  if (!open) return null;

  const chooseFile = files => {
    const nextFile = files?.[0] || null;
    const validation = validateFairPriceImage(nextFile);
    if (validation) {
      setError(validation);
      setState(STATE.ERROR);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
    setResult(null);
    setError('');
    setState(STATE.PREVIEW);
  };

  const resetCapture = () => {
    abortRef.current?.abort();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    setResult(null);
    setError('');
    setState(STATE.CAPTURE);
  };

  const analyze = async () => {
    const validation = validateFairPriceImage(file);
    if (validation) {
      setError(validation);
      setState(STATE.ERROR);
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState(STATE.ANALYZING);
    setError('');
    try {
      const response = await analyzeFairPriceImage({ image: file, signal: controller.signal });
      setResult(response);
      setState(STATE.RESULT);
    } catch (requestError) {
      if (requestError?.name === 'AbortError') return;
      setError(requestError?.data?.error?.message || requestError?.message || 'Could not analyze this image. Try again.');
      setState(STATE.ERROR);
    }
  };

  return (
    <div className="scanner-layer" role="presentation">
      <button type="button" className="scanner-backdrop" aria-label="Close fair price check" onClick={onClose} />
      <section className="scanner-sheet fair-price-sheet" role="dialog" aria-modal="true" aria-labelledby="fair-price-title">
        <div className="scanner-header">
          <div>
            <p className="scanner-kicker">AI Vision</p>
            <h2 id="fair-price-title">{text.title}</h2>
          </div>
          <button type="button" className="scanner-close pressable" onClick={onClose} aria-label="Close">×</button>
        </div>

        {state === STATE.CAPTURE && (
          <div className="scanner-state scanner-state--capture">
            <div className="scanner-icon fair-price-icon" aria-hidden="true">₪</div>
            <h3>{text.captureTitle}</h3>
            <p>{text.captureText}</p>
            <input ref={inputRef} className="scanner-input" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={event => chooseFile(event.target.files)} />
            <button type="button" className="scanner-primary pressable" onClick={() => inputRef.current?.click()}>{text.choose}</button>
            <button type="button" className="scanner-secondary pressable" onClick={onBack}>{text.back}</button>
          </div>
        )}

        {(state === STATE.PREVIEW || state === STATE.ANALYZING) && (
          <div className="scanner-state">
            {previewUrl && <img className="scanner-preview" src={previewUrl} alt="Selected product preview" />}
            <p className="scanner-privacy">{text.privacy}</p>
            <button type="button" className="scanner-primary pressable" onClick={analyze} disabled={state === STATE.ANALYZING}>
              {state === STATE.ANALYZING ? text.analyzing : text.analyze}
            </button>
            <button type="button" className="scanner-secondary pressable" onClick={resetCapture} disabled={state === STATE.ANALYZING}>{text.another}</button>
          </div>
        )}

        {state === STATE.ERROR && (
          <div className="scanner-state scanner-state--error">
            <div className="scanner-icon scanner-icon--error" aria-hidden="true">!</div>
            <h3>{text.failed}</h3>
            <p>{error}</p>
            <button type="button" className="scanner-primary pressable" onClick={file ? analyze : () => inputRef.current?.click()}>{text.retry}</button>
            <button type="button" className="scanner-secondary pressable" onClick={resetCapture}>{text.another}</button>
            <input ref={inputRef} className="scanner-input" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={event => chooseFile(event.target.files)} />
          </div>
        )}

        {state === STATE.RESULT && result && (
          <div className="scanner-state fair-price-result">
            <div className="fair-price-result__heading">
              <span className="scanner-status">{result.pricing ? text.title : text.unavailable}</span>
              <span className="scanner-confidence">{confidenceLabel(result.recognition?.confidence, language)} · {Math.round((result.recognition?.confidence || 0) * 100)}%</span>
            </div>
            <h3>{productTitle(result, language)}</h3>
            <p>{friendlyLabel(result.recognition?.category)} · {friendlyLabel(result.recognition?.subcategory)}</p>
            {result.pricing ? (
              <div className="fair-price-card">
                <span>{text.typical}</span>
                <strong>{result.pricing.min}–{result.pricing.max} {result.pricing.currency}</strong>
                <small>{text.recognition}: {confidenceLabel(result.recognition?.confidence, language)}</small>
                <small>{text.priceMatch}: {matchLabel(result.pricing.matchType, text)}</small>
              </div>
            ) : (
              <div className="fair-price-card fair-price-card--empty">{result.message || text.unavailable}</div>
            )}
            {result.message && result.pricing && <p className="fair-price-message">{result.message === 'Estimated from similar products.' ? text.similar : result.message}</p>}
            <p className="scanner-retake">{result.disclaimer || text.disclaimer}</p>
            <button type="button" className="scanner-primary pressable" onClick={resetCapture}>{text.scanAgain}</button>
            <button type="button" className="scanner-secondary pressable" onClick={onBack}>{text.back}</button>
          </div>
        )}
      </section>
    </div>
  );
}
