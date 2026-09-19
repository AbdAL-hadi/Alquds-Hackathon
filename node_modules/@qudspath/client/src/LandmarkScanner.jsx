import { useEffect, useRef, useState } from 'react';
import { analyzeHeritageImage, validateDiscoveryImage } from './discoveryApi.js';
import { localizedValue } from './services/text.js';

const STATE = Object.freeze({ CAPTURE: 'capture', PREVIEW: 'preview', ANALYZING: 'analyzing', RESULT: 'result', ERROR: 'error' });

function resultLanguage(preferredLanguage) {
  return preferredLanguage === 'ar' ? 'ar' : 'en';
}

function resultText(value, preferredLanguage, fallback = '') {
  return localizedValue(value, resultLanguage(preferredLanguage)) || localizedValue(value, 'en') || fallback;
}

function StatusBadge({ result }) {
  const label = result?.status === 'identified' ? 'Identified' : result?.status === 'unsupported' ? 'Unsupported' : 'Uncertain';
  return <span className={`scanner-status scanner-status--${result?.status || 'uncertain'}`}>{label}</span>;
}

export default function LandmarkScanner({ open, journey, currentStop, position, preferredLanguage = 'en', onClose }) {
  const [state, setState] = useState(STATE.CAPTURE);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const language = resultLanguage(preferredLanguage);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    abortRef.current?.abort();
  }, [previewUrl]);

  useEffect(() => {
    if (!open) return;
    setState(STATE.CAPTURE);
    setError('');
    setResult(null);
  }, [open]);

  if (!open) return null;

  const chooseFile = selected => {
    const nextFile = selected?.[0] || null;
    const validation = validateDiscoveryImage(nextFile);
    if (validation) {
      setError(validation);
      setState(STATE.ERROR);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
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
    const validation = validateDiscoveryImage(file);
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
      const response = await analyzeHeritageImage({
        image: file,
        latitude: position?.latitude ?? null,
        longitude: position?.longitude ?? null,
        journeyId: journey?.id,
        currentStopId: currentStop?.placeId,
        preferredLanguage: language,
        signal: controller.signal,
      });
      setResult(response.data);
      setState(STATE.RESULT);
    } catch (requestError) {
      if (requestError?.name === 'AbortError') return;
      setError(requestError?.data?.error?.message || requestError?.message || 'Could not analyze this image. Try again.');
      setState(STATE.ERROR);
    }
  };

  const title = language === 'ar' ? 'اكتشف القدس' : 'Discover Jerusalem';
  const privacy = language === 'ar'
    ? 'الصورة تُستخدم للتحليل فقط ولا تُنشر في الخلاصة ولا تُحفظ كمنشور.'
    : 'This photo is analyzed only. It is not posted to Feed and is not stored as a Feed upload.';

  return (
    <div className="scanner-layer" role="presentation">
      <button type="button" className="scanner-backdrop" aria-label="Close discovery scanner" onClick={onClose} />
      <section className="scanner-sheet" role="dialog" aria-modal="true" aria-labelledby="scanner-title">
        <div className="scanner-header">
          <div>
            <p className="scanner-kicker">AI Vision Guide</p>
            <h2 id="scanner-title">{title}</h2>
          </div>
          <button type="button" className="scanner-close pressable" onClick={onClose} aria-label="Close">×</button>
        </div>

        {state === STATE.CAPTURE && (
          <div className="scanner-state scanner-state--capture">
            <div className="scanner-icon" aria-hidden="true">⌖</div>
            <h3>{language === 'ar' ? 'صوّر معلماً أو تفصيلاً تراثياً' : 'Capture a landmark or heritage detail'}</h3>
            <p>{privacy}</p>
            <input ref={inputRef} className="scanner-input" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={event => chooseFile(event.target.files)} />
            <button type="button" className="scanner-primary pressable" onClick={() => inputRef.current?.click()}>{language === 'ar' ? 'اختيار أو التقاط صورة' : 'Choose or Capture Photo'}</button>
            <button type="button" className="scanner-secondary pressable" onClick={onClose}>{language === 'ar' ? 'رجوع للرحلة' : 'Return to Journey'}</button>
          </div>
        )}

        {(state === STATE.PREVIEW || state === STATE.ANALYZING) && (
          <div className="scanner-state">
            {previewUrl && <img className="scanner-preview" src={previewUrl} alt="Selected heritage scene preview" />}
            <p className="scanner-privacy">{privacy}</p>
            <button type="button" className="scanner-primary pressable" onClick={analyze} disabled={state === STATE.ANALYZING}>{state === STATE.ANALYZING ? (language === 'ar' ? 'جاري التحليل…' : 'Analyzing…') : (language === 'ar' ? 'تحليل الصورة' : 'Analyze Image')}</button>
            <button type="button" className="scanner-secondary pressable" onClick={resetCapture} disabled={state === STATE.ANALYZING}>{language === 'ar' ? 'اختيار صورة أخرى' : 'Choose Another'}</button>
          </div>
        )}

        {state === STATE.ERROR && (
          <div className="scanner-state scanner-state--error">
            <div className="scanner-icon scanner-icon--error" aria-hidden="true">!</div>
            <h3>{language === 'ar' ? 'تعذّر التحليل' : 'Analysis failed'}</h3>
            <p>{error}</p>
            <button type="button" className="scanner-primary pressable" onClick={file ? analyze : () => inputRef.current?.click()}>{language === 'ar' ? 'حاول مرة أخرى' : 'Try Again'}</button>
            <button type="button" className="scanner-secondary pressable" onClick={resetCapture}>{language === 'ar' ? 'اختيار صورة أخرى' : 'Choose Another'}</button>
            <input ref={inputRef} className="scanner-input" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={event => chooseFile(event.target.files)} />
          </div>
        )}

        {state === STATE.RESULT && result && (
          <div className="scanner-state scanner-state--result">
            <div className="scanner-result-top">
              <StatusBadge result={result} />
              <span className="scanner-confidence">{result.confidenceLabel} · {Math.round((result.confidence || 0) * 100)}%</span>
            </div>
            <h3>{resultText(result.subject, language, 'Heritage detail')}</h3>
            <p>{resultText(result.explanation, language)}</p>
            <div className="scanner-result-block">
              <h4>{language === 'ar' ? 'لماذا يهم؟' : 'Why it matters'}</h4>
              <p>{resultText(result.heritageRelevance, language)}</p>
            </div>
            {result.observations?.length > 0 && <ul className="scanner-list">{result.observations.map(item => <li key={item}>{item}</li>)}</ul>}
            {result.visibleText?.length > 0 && <div className="scanner-result-block"><h4>{language === 'ar' ? 'نص ظاهر' : 'Visible text'}</h4><p>{result.visibleText.join(' · ')}</p></div>}
            {result.limitations?.length > 0 && <p className="scanner-limitations">{result.limitations.join(' · ')}</p>}
            <p className="scanner-retake">{resultText(result.retakeHint, language)}</p>
            <button type="button" className="scanner-primary pressable" onClick={resetCapture}>{language === 'ar' ? 'مسح صورة أخرى' : 'Scan Again'}</button>
            <button type="button" className="scanner-secondary pressable" onClick={onClose}>{language === 'ar' ? 'رجوع للرحلة' : 'Return to Journey'}</button>
          </div>
        )}
      </section>
    </div>
  );
}
