import { useEffect, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { IconButton } from './Button.jsx';
import { Dialog, openModal } from './Dialog.jsx';
import { t } from '../lib/i18n.js';
import { httpUrl } from '../lib/html.js';
import { useStore } from '../lib/store.js';
import { appearanceStore, playsAnimations } from '../store/appearance.js';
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
 */
export function MediaGrid({ items, children }) {
  const count = Math.min(items.length, 4);
  const aspect = count === 1 ? aspectOf(items[0]) : 16 / 9;
  return (
    // --media-aspect lets a container size the grid by its shape (the compose previews cap it).
    <div class={`media-gallery media-gallery--count-${count}`} style={{ aspectRatio: String(aspect), '--media-aspect': String(aspect) }}>
      {children}
    </div>
  );
}

/**
 * Grid of a post's media attachments with the sensitive-media cover.
 * Clicking an image opens the full-screen viewer.
 */
export function MediaGallery({ media, sensitive, defaultVisible = !sensitive }) {
  const [visible, setVisible] = useState(defaultVisible);
  useEffect(() => setVisible(defaultVisible), [defaultVisible]);
  if (!media?.length) return null;

  const items = media.slice(0, 4);
  const open = (index) => openModal((close) => <MediaViewer media={media} index={index} onClose={close} />);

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
        </div>
      ))}
      {!visible && (
        <button type="button" class="media-gallery__cover" onClick={() => setVisible(true)} data-hotkey="media-toggle">
          <span class="media-gallery__cover-title">{sensitive ? t('media.sensitive') : t('media.hidden')}</span>
          <span class="media-gallery__cover-hint">{t('media.clickToShow')}</span>
        </button>
      )}
      {/* Any media can be hidden again, as in Mastodon; ALT badges sit at the other corner. */}
      {visible && (
        <IconButton overlay icon="visibility_off" label={t('media.hide')} className="media-gallery__hide" onClick={() => setVisible(false)} data-hotkey="media-toggle" />
      )}
    </MediaGrid>
  );
}

function MediaThumb({ media: m, hidden, onOpen }) {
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
        <span class="media-gallery__badge">GIF</span>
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
        {alt && <span class="media-gallery__badge">ALT</span>}
      </button>
    );
  }
  return (
    <a class="media-gallery__unknown" href={httpUrl(m.remote_url) || httpUrl(m.url)} target="_blank" rel="noopener noreferrer">
      <Icon name="external" /> {t('media.unknown')}
    </a>
  );
}

/** Full-screen media viewer with previous / next. */
export function MediaViewer({ media, index: start = 0, onClose }) {
  const [index, setIndex] = useState(start);
  const m = media[index];
  const go = (d) => setIndex((i) => (i + d + media.length) % media.length);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [media.length]);
  return (
    <Dialog size="media" onClose={onClose} title="">
      <div class="media-viewer" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <IconButton overlay icon="close" size="lg" label={t('dialog.close')} className="media-viewer__close" onClick={onClose} />
        {m.type === 'image' && <img class="media-viewer__media" src={m.url} alt={m.description || ''} />}
        {(m.type === 'video' || m.type === 'gifv') && (
          <video class="media-viewer__media" src={m.url} controls={m.type === 'video'} autoplay loop={m.type === 'gifv'} muted={m.type === 'gifv'} playsinline />
        )}
        {media.length > 1 && (
          <>
            <IconButton overlay icon="left" size="lg" label={t('media.previous')} className="media-viewer__nav media-viewer__nav--prev" onClick={() => go(-1)} />
            <IconButton overlay icon="right" size="lg" label={t('media.next')} className="media-viewer__nav media-viewer__nav--next" onClick={() => go(1)} />
          </>
        )}
        {m.description && <p class="media-viewer__caption">{m.description}</p>}
      </div>
    </Dialog>
  );
}
