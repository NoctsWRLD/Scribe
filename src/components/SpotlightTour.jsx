import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '../i18n';

const PAD = 6;

function findVisibleTarget(selector) {
  if (!selector) return null;
  const matches = document.querySelectorAll(selector);
  for (const el of matches) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return el;
  }
  return null;
}

/**
 * Interactive spotlight walkthrough. Highlights one element at a time using
 * the design system's floating surface and vermilion hairline border.
 */
export default function SpotlightTour({ isOpen, steps, onClose }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));
  const panelRef = useRef(null);
  const titleId = useId();
  const current = steps[index] || null;

  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    if (!current?.selector) {
      setRect(null);
      return;
    }
    const el = findVisibleTarget(current.selector);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom });
  }, [current]);

  useEffect(() => {
    if (!isOpen) return undefined;
    panelRef.current?.focus();
    const el = findVisibleTarget(current?.selector);
    if (el) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    }
    // Measured on the next frame so the browser has finished scrolling and the panel is laid out.
    const raf = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isOpen, current, measure]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      } else if (event.key === 'ArrowRight' && index < steps.length - 1) {
        setIndex((i) => i + 1);
      } else if (event.key === 'ArrowLeft' && index > 0) {
        setIndex((i) => i - 1);
      } else if (event.key === 'Tab') {
        // The panel is a modal: Tab cycles through its own controls only.
        const items = [...(panelRef.current?.querySelectorAll('a[href], button:not([disabled])') || [])];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, index, steps.length, onClose]);

  if (!isOpen || !current) return null;

  const isFirst = index === 0;
  const isLast = index === steps.length - 1;
  const isMobile = viewport.w < 640;

  let cardStyle;
  if (isMobile) {
    const targetLow = rect && rect.top > viewport.h * 0.52;
    cardStyle = targetLow
      ? { top: '4.25rem', left: '1rem', right: '1rem' }
      : { bottom: 'calc(1rem + env(safe-area-inset-bottom))', left: '1rem', right: '1rem' };
  } else if (rect) {
    const cardWidth = 352;
    const placeAbove = viewport.h - rect.bottom < 230 && rect.top > 230;
    const top = placeAbove ? Math.max(16, rect.top - 220) : Math.min(viewport.h - 220, rect.bottom + 14);
    const left = Math.min(Math.max(16, rect.left), viewport.w - cardWidth - 16);
    cardStyle = { top: `${top}px`, left: `${left}px`, width: `${cardWidth}px` };
  } else {
    cardStyle = { top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '22rem' };
  }

  return (
    <div className="fixed inset-0 z-50">
      {/* Click-blocker over the whole viewport so stray taps don't trigger background controls */}
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-sm border-2 border-rp-accent transition-[top,left,width,height] duration-200"
          style={{
            top: Math.max(4, rect.top - PAD),
            left: Math.max(4, rect.left - PAD),
            width: Math.min(rect.width + PAD * 2, viewport.w - 8 - Math.max(4, rect.left - PAD)),
            height: rect.height + PAD * 2,
            boxShadow: '0 0 0 9999px color-mix(in srgb, var(--rp-sunken) 78%, transparent)',
          }}
        />
      ) : (
        <div className="pointer-events-none fixed inset-0 bg-rp-sunken/80" aria-hidden="true" />
      )}

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={cardStyle}
        className="floating modal-pop fixed z-50 p-4 sm:p-5"
      >
        <p className="eyebrow">{index + 1} / {steps.length}</p>
        <h2 id={titleId} className="mt-2 text-title text-rp-text">{current.title}</h2>
        <p className="mt-2 text-body text-rp-muted">{current.body}</p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={onClose} className="btn btn-link px-0">
            {t('Preskoči')}
          </button>
          <div className="flex items-center gap-2">
            {!isFirst && (
              <button type="button" onClick={() => setIndex((i) => i - 1)} className="btn btn-sm">
                {t('Nazaj')}
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? onClose() : setIndex((i) => i + 1))}
              className="btn btn-primary btn-sm"
            >
              {isLast ? t('Končaj') : t('Naprej')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
