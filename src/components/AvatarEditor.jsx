import { useRef, useState } from 'react';
import Modal from './Modal';
import { useI18n } from '../i18n';

const FRAME = 224;
const STEP = 0.05;
const clamp = (value) => Math.min(1, Math.max(0, value));

/**
 * Lets the student frame a new profile picture before it is saved: drag (or
 * arrow keys) to move it, the slider to zoom. The round preview shows exactly
 * what makeAvatar will cut, because both use the same crop { zoom, x, y }.
 */
export default function AvatarEditor({ file, saving, onCancel, onSave }) {
  const { t } = useI18n();
  const [url] = useState(() => URL.createObjectURL(file));
  const [natural, setNatural] = useState(null);
  const [crop, setCrop] = useState({ zoom: 1, x: 0.5, y: 0.5 });
  const drag = useRef(null);

  function finish(action) {
    URL.revokeObjectURL(url);
    action();
  }

  // Moving the pointer by one screen pixel moves the image by one pixel, at any zoom.
  function move(dx, dy) {
    if (!natural) return;
    const side = Math.min(natural.width, natural.height) / crop.zoom;
    const perPixel = side / FRAME;
    const rangeX = natural.width - side;
    const rangeY = natural.height - side;
    setCrop((previous) => ({
      ...previous,
      x: rangeX > 0 ? clamp(previous.x - (dx * perPixel) / rangeX) : previous.x,
      y: rangeY > 0 ? clamp(previous.y - (dy * perPixel) / rangeY) : previous.y,
    }));
  }

  function onKeyDown(event) {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!delta) return;
    event.preventDefault();
    setCrop((previous) => ({ ...previous, x: clamp(previous.x + delta[0] * STEP), y: clamp(previous.y + delta[1] * STEP) }));
  }

  const position = `${crop.x * 100}% ${crop.y * 100}%`;

  return (
    <Modal
      isOpen
      size="sm"
      onClose={() => finish(onCancel)}
      title={t('Uredi sliko')}
      description={t('Povleci sliko, da jo premakneš, z drsnikom jo povečaš.')}
      footer={(
        <>
          <button type="button" onClick={() => finish(onCancel)} disabled={saving} className="btn">{t('Prekliči')}</button>
          <button type="button" onClick={() => finish(() => onSave(crop))} disabled={saving || !natural} className="btn btn-primary">
            {saving ? t('Shranjujem …') : t('Shrani sliko')}
          </button>
        </>
      )}
    >
      <div className="grid justify-items-center gap-5">
        <div
          tabIndex={0}
          role="group"
          aria-label={t('Položaj slike: premakni jo s puščicami')}
          onKeyDown={onKeyDown}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = [event.clientX, event.clientY];
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            move(event.clientX - drag.current[0], event.clientY - drag.current[1]);
            drag.current = [event.clientX, event.clientY];
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
          className="cursor-grab touch-none select-none overflow-hidden rounded-full border border-rp-line-strong bg-rp-raised active:cursor-grabbing"
          style={{ width: FRAME, height: FRAME }}
        >
          <img
            src={url}
            alt=""
            draggable={false}
            onLoad={(event) => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            className="pointer-events-none h-full w-full object-cover"
            style={{ objectPosition: position, transformOrigin: position, transform: `scale(${crop.zoom})` }}
          />
        </div>
        <div className="w-full">
          <label className="field-label" htmlFor="avatar-zoom">{t('Povečava')}</label>
          <input
            id="avatar-zoom"
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={crop.zoom}
            onChange={(event) => setCrop({ ...crop, zoom: Number(event.target.value) })}
            className="w-full accent-[var(--rp-accent)]"
          />
        </div>
      </div>
    </Modal>
  );
}
