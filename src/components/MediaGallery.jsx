import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { IconButton } from './Button.jsx';
import { DropdownMenu } from './DropdownMenu.jsx';
import { InfoPanel } from './InfoPanel.jsx';
import { ActionBar } from './ActionBar.jsx';
import { Dialog, openModal } from './Dialog.jsx';
import { t } from '../lib/i18n.js';
import { httpUrl } from '../lib/html.js';
import { useStore } from '../lib/store.js';
import { appearanceStore, playsAnimations } from '../store/appearance.js';
import { useStatus } from '../store/entities.js';
import { blurhashAverage } from '../lib/blurhash.js';
import './MediaGallery.css';

function focusPosition(m) {
  const f = m.meta?.focus;
  if (!f) return undefined;
  return `${((f.x + 1) / 2) * 100}% ${((1 - f.y) / 2) * 100}%`;
}

export function aspectOf(m) {
  const o = m.meta?.small || m.meta?.original;
  if (!o || !o.width || !o.height) return 16 / 9;
  return Math.min(Math.max(o.width / o.height, 1 / 1.2), 2.5);
}

/**
 * The arrangement of up to four media items, as in a post: one fills the width at its own
 * shape (within limits, with no height cap, like Mastodon), two side by side, three as one large and two small, four in a 2×2
 * grid. Used by the post gallery and by the compose form's attachment previews.
 * children: one .media-gallery__item per item, then anything laid over the grid (cover, buttons).
 * compact: a single item stays small (at most --size-compose-media wide or tall), as the compose
 * form's previews in Mastodon 5; two or more still use the whole width.
 */
export function MediaGrid({ items, compact = false, children }) {
  const count = Math.min(items.length, 4);
  const aspect = count === 1 ? aspectOf(items[0]) : 16 / 9;
  return (
    // --media-aspect sizes a compact single item by its shape.
    <div class={`media-gallery media-gallery--count-${count}${compact ? ' media-gallery--compact' : ''}`} style={{ aspectRatio: String(aspect), '--media-aspect': String(aspect) }}>
      {children}
    </div>
  );
}

/**
 * Whether a post's media shows at first, by the account's setting (reading:expand:media).
 * With the default one, sensitive media (always the case behind a content warning) stays
 * covered, and takes a click, as in Mastodon.
 */
export function mediaVisibleAtFirst(sensitive, pref) {
  if (pref === 'show_all') return true;
  if (pref === 'hide_all') return false;
  return !sensitive;
}

/** Opens the full-screen viewer at one of a post's media items. */
export const openMediaViewer = (media, index, statusId) =>
  openModal((close) => <MediaViewer media={media} index={index} statusId={statusId} onClose={close} />);

/**
 * The cover over hidden media; clicking it shows the media. compact: the title only, for a
 * small tile (the account's media grid).
 */
export function MediaCover({ sensitive, onShow, compact = false }) {
  return (
    <button type="button" class="media-gallery__cover" onClick={onShow} data-hotkey="media-toggle">
      <span class="media-gallery__cover-title">{sensitive ? t('media.sensitive') : t('media.hidden')}</span>
      {!compact && <span class="media-gallery__cover-hint">{t('media.clickToShow')}</span>}
    </button>
  );
}

/**
 * Grid of a post's media attachments with the sensitive-media cover.
 * Clicking an image opens the full-screen viewer (with the post's buttons when statusId is given).
 */
export function MediaGallery({ media, sensitive, defaultVisible = !sensitive, statusId }) {
  const [visible, setVisible] = useState(defaultVisible);
  useEffect(() => setVisible(defaultVisible), [defaultVisible]);
  if (!media?.length) return null;

  const items = media.slice(0, 4);
  const open = (index) => openMediaViewer(media, index, statusId);

  if (items.length === 1 && items[0].type === 'audio') {
    return (
      <div class="media-gallery media-gallery--audio">
        <audio class="media-gallery__audio" src={items[0].url} controls preload="none" aria-label={items[0].description || t('media.audio')} />
      </div>
    );
  }

  return (
    <MediaGrid items={items}>
      {items.map((m, i) => (
        <div key={m.id} class="media-gallery__item">
          <MediaThumb media={m} hidden={!visible} onOpen={() => open(i)} />
          {visible && m.type === 'image' && m.description && <AltBadge description={m.description} />}
        </div>
      ))}
      {!visible && <MediaCover sensitive={sensitive} onShow={() => setVisible(true)} />}
      {/* Any media can be hidden again, as in Mastodon; ALT badges sit at the other corner. */}
      {visible && (
        <IconButton overlay icon="visibility_off" label={t('media.hide')} className="media-gallery__hide" onClick={() => setVisible(false)} data-hotkey="media-toggle" />
      )}
    </MediaGrid>
  );
}

/**
 * One media item, filling its box. tile: as a square in the account's media grid, where a
 * video is its still picture with a play mark and opens the viewer, as in Mastodon.
 */
export function MediaThumb({ media: m, hidden, onOpen, tile = false }) {
  const autoplay = useStore(appearanceStore, playsAnimations);
  const alt = m.description || '';
  const pos = focusPosition(m);
  if (hidden) {
    return m.blurhash || m.preview_url ? <span class="media-gallery__placeholder" /> : null;
  }
  if (m.type === 'gifv') {
    // Without autoplay (the appearance option) a GIF plays while the pointer or focus is on it.
    const play = (e) => e.currentTarget.querySelector('video')?.play().catch(() => {});
    const stop = (e) => { const v = e.currentTarget.querySelector('video'); if (v) { v.pause(); v.currentTime = 0; } };
    const hover = autoplay ? {} : { onMouseEnter: play, onMouseLeave: stop, onFocus: play, onBlur: stop };
    return (
      <button type="button" class="media-gallery__button" onClick={onOpen} data-hotkey="media-open" aria-label={alt || t('media.gifv')} {...hover}>
        <video class="media-gallery__media" src={m.url} poster={m.preview_url} muted loop autoplay={autoplay} preload={autoplay ? 'auto' : 'metadata'} playsinline aria-label={alt} />
        <span class="media-badge media-gallery__badge-slot">GIF</span>
      </button>
    );
  }
  if (m.type === 'video' && tile) {
    return (
      <button type="button" class="media-gallery__button" onClick={onOpen} data-hotkey="media-open" aria-label={alt || t('media.video')}>
        <img class="media-gallery__media" src={m.preview_url} alt="" loading="lazy" style={pos ? { objectPosition: pos } : undefined} />
        <span class="media-gallery__play"><Icon name="play" /></span>
      </button>
    );
  }
  if (m.type === 'video') {
    return <video class="media-gallery__media" src={m.url} poster={m.preview_url} controls preload="none" playsinline aria-label={alt} />;
  }
  if (m.type === 'audio') {
    return <audio class="media-gallery__audio" src={m.url} controls preload="none" aria-label={alt} />;
  }
  if (m.type === 'image') {
    return (
      <button type="button" class="media-gallery__button" onClick={onOpen} data-hotkey="media-open">
        <img class="media-gallery__media" src={m.preview_url || m.url} alt={alt} title={alt} loading="lazy" style={pos ? { objectPosition: pos } : undefined} />
      </button>
    );
  }
  return (
    <a class="media-gallery__unknown" href={httpUrl(m.remote_url) || httpUrl(m.url)} target="_blank" rel="noopener noreferrer">
      <Icon name="external" /> {t('media.unknown')}
    </a>
  );
}

/** The ALT badge on a picture: shows its description in a small panel, as in Mastodon. */
export function AltBadge({ description }) {
  return (
    <span class="media-gallery__badge-slot">
      <DropdownMenu
        align="start"
        label={t('media.description')}
        trigger={({ toggle, open }) => (
          <button type="button" class="media-badge media-badge--button" aria-expanded={open} aria-label={t('media.description')} onClick={toggle}>ALT</button>
        )}
        content={({ close }) => (
          <InfoPanel title={t('media.description')} onClose={close}>
            <p class="info-panel__text">{description}</p>
          </InfoPanel>
        )}
      />
    </span>
  );
}

/**
 * The size of a zoomed-in picture, as in Mastodon: it fills the screen across its narrower side
 * (the width of a tall picture, the height of a wide one), at most at its actual size, so it
 * scrolls one way only.
 */
export function zoomedSize(original, stage) {
  const ratio = original.width / original.height;
  const width = ratio < stage.width / stage.height
    ? Math.min(stage.width, original.width)
    : Math.min(stage.height, original.height) * ratio;
  return { width: Math.round(width), height: Math.round(width / ratio) };
}

const SWIPE_CHANGE = 400; // px, or a quarter of the window if that is less (as Mastodon)
const SWIPE_CLOSE = 150;
const DRAG_START = 8; // px before a press becomes a drag
const DOUBLE_CLICK = 250; // ms

/**
 * Full-screen media viewer, as in Mastodon: previous / next (arrows, keys, swipe), page dots,
 * "zoom to actual size" (see zoomedSize) for pictures larger than the screen (also a double click; drag to look
 * around), a click on the picture hides or shows the controls, a click beside it or a swipe up or
 * down closes it. The background takes the picture's average colour. With statusId, the post's
 * reply / boost / favourite buttons and a link to the post are underneath.
 */
export function MediaViewer({ media, index: start = 0, statusId, onClose }) {
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [drag, setDrag] = useState(null); // { x, y } offset while swiping
  const stageRef = useRef(null);
  const press = useRef(null); // the pointer press in progress
  const zoomPoint = useRef(null); // where to centre a zoom, as fractions of the picture
  const clickTimer = useRef(null);
  const wrapper = useStatus(statusId);
  const status = wrapper?.reblog || wrapper;
  const m = media[index];

  const goTo = (i) => {
    setIndex(((i % media.length) + media.length) % media.length);
    setZoomed(false);
  };
  const go = (d) => goTo(index + d);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
      if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, media.length]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const measure = () => setStage({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => () => clearTimeout(clickTimer.current), []);

  const original = m.meta?.original || {};
  const zoomable = m.type === 'image' && stage.width > 0
    && (original.width > stage.width || original.height > stage.height);
  const zoomSize = zoomable ? zoomedSize(original, stage) : null;

  // Zooming in: scroll so the chosen point (or the middle) is in the centre.
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!zoomed || !el) return;
    const p = zoomPoint.current || { x: 0.5, y: 0.5 };
    el.scrollLeft = p.x * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = p.y * el.scrollHeight - el.clientHeight / 2;
    zoomPoint.current = null;
  }, [zoomed]);

  const toggleZoom = (e) => {
    if (!zoomable) return;
    if (!zoomed && e?.currentTarget?.getBoundingClientRect) {
      const r = e.currentTarget.getBoundingClientRect();
      zoomPoint.current = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    }
    setZoomed((z) => !z);
  };

  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest('button, a, video[controls], audio')) return;
    const el = stageRef.current;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, axis: null, moved: false };
  };
  const onPointerMove = (e) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < DRAG_START) return;
    if (!p.moved) {
      p.moved = true;
      p.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (zoomed) {
      // Touch scrolls the picture natively; a mouse drags it.
      if (e.pointerType === 'mouse') {
        stageRef.current.scrollLeft = p.left - dx;
        stageRef.current.scrollTop = p.top - dy;
      }
      return;
    }
    setDrag(p.axis === 'x' ? { x: dx, y: 0 } : { x: 0, y: dy });
  };
  const onPointerUp = (e) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = p.moved ? { ...p, id: null, justDragged: true } : null;
    setDrag(null);
    if (!p.moved || zoomed) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (p.axis === 'x' && media.length > 1 && Math.abs(dx) > Math.min(window.innerWidth / 4, SWIPE_CHANGE)) go(dx > 0 ? -1 : 1);
    if (p.axis === 'y' && Math.abs(dy) > SWIPE_CLOSE) onClose();
  };
  // A drag ends with a click on whatever is under the pointer: ignore that one.
  const afterDrag = () => {
    if (press.current?.justDragged) { press.current = null; return true; }
    return false;
  };

  const onStageClick = (e) => {
    if (afterDrag()) return;
    if (e.target === e.currentTarget || e.target.classList.contains('media-viewer__frame')) onClose();
  };
  // One click shows or hides the controls; two zoom (so the first waits a moment).
  const onMediaClick = (e) => {
    e.stopPropagation();
    if (afterDrag()) return;
    if (clickTimer.current) {
      clearTimeout(clickTimer.current);
      clickTimer.current = null;
      toggleZoom(e);
      return;
    }
    clickTimer.current = setTimeout(() => {
      clickTimer.current = null;
      setChromeHidden((h) => !h);
    }, DOUBLE_CLICK);
  };

  const tint = blurhashAverage(m.blurhash);
  const offset = drag ? { transform: `translate(${drag.x}px, ${drag.y}px)` } : undefined;
  const alt = m.description || '';

  return (
    <Dialog size="media" onClose={onClose} title="">
      <div class={`media-viewer${chromeHidden ? ' media-viewer--bare' : ''}`} style={tint ? { '--media-tint': tint } : undefined}>
        <div
          ref={stageRef}
          class={`media-viewer__stage${zoomed ? ' media-viewer__stage--zoomed' : ''}`}
          onClick={onStageClick}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div class="media-viewer__frame">
            {m.type === 'image' && (
              <img
                key={m.id}
                class="media-viewer__media"
                src={m.url}
                alt={alt}
                width={zoomed ? zoomSize?.width : undefined}
                height={zoomed ? zoomSize?.height : undefined}
                draggable={false}
                style={offset}
                onClick={onMediaClick}
              />
            )}
            {m.type === 'gifv' && (
              <video key={m.id} class="media-viewer__media" src={m.url} autoplay loop muted playsinline aria-label={alt} style={offset} onClick={onMediaClick} />
            )}
            {m.type === 'video' && (
              <video key={m.id} class="media-viewer__media" src={m.url} poster={m.preview_url} controls autoplay playsinline aria-label={alt} style={offset} />
            )}
          </div>
        </div>

        <div class="media-viewer__controls">
          {zoomable && (
            <IconButton
              onMedia
              icon={zoomed ? 'zoomFit' : 'zoomActual'}
              size="lg"
              label={t(zoomed ? 'media.zoomOut' : 'media.zoomIn')}
              className="media-viewer__zoom"
              onClick={() => setZoomed((z) => !z)}
            />
          )}
          <IconButton onMedia icon="close" size="lg" label={t('dialog.close')} className="media-viewer__close" onClick={onClose} />
        </div>
        {media.length > 1 && (
          <>
            <IconButton onMedia icon="left" size="lg" label={t('media.previous')} className="media-viewer__nav media-viewer__nav--prev" onClick={() => go(-1)} />
            <IconButton onMedia icon="right" size="lg" label={t('media.next')} className="media-viewer__nav media-viewer__nav--next" onClick={() => go(1)} />
          </>
        )}
        <div class="media-viewer__overlay">
          {media.length > 1 && (
            <div class="media-viewer__dots">
              {media.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  class={`media-viewer__dot${i === index ? ' is-active' : ''}`}
                  aria-label={t('media.page', { n: i + 1, total: media.length })}
                  aria-current={i === index ? 'true' : undefined}
                  onClick={() => goTo(i)}
                />
              ))}
            </div>
          )}
          {status && <ActionBar status={status} variant="media" onLeave={onClose} />}
        </div>
      </div>
    </Dialog>
  );
}
