import { createContext } from 'preact';
import { useContext, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { IconButton } from './Button.jsx';
import { t } from '../lib/i18n.js';
import { useStore } from '../lib/store.js';
import { appearanceStore } from '../store/appearance.js';
import './Column.css';

/** Lets content inside a column know about its scroll container. */
export const ColumnContext = createContext({ scrollRef: { current: null } });
export const useColumn = () => useContext(ColumnContext);

/**
 * Column frame: header (icon, title, back button, settings toggle, layout controls) and a scrolling body.
 *
 * props:
 *   icon, title       header
 *   onBack            show a back button
 *   settings          JSX shown in a collapsible settings panel
 *   headerActions     extra icon buttons in the header
 *   layout            { pinned, onPin, onRemove, onMoveLeft, onMoveRight } — column-layout controls
 *   pageScroll        the whole page scrolls (single-column layout) instead of the column body;
 *                     the header stays at the top of the window
 */
export function Column({ icon, title, onBack, settings, headerActions, layout, children, label, pageScroll = false }) {
  const scrollRef = useRef(null);
  const bodyRef = useRef(null);
  // scrollRef always points at whatever scrolls: the column body, or the page itself.
  useLayoutEffect(() => {
    scrollRef.current = pageScroll ? document.scrollingElement : bodyRef.current;
  }, [pageScroll]);
  const [showSettings, setShowSettings] = useState(false);
  const headerAlign = useStore(appearanceStore, (a) => a.columnHeader); // start | center
  const hasPanel = settings || layout;

  const scrollTop = () => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <section class={`column column--header-${headerAlign}${pageScroll ? ' column--page-scroll' : ''}`} aria-label={label || title}>
      <header class="column__header">
        <div class="column__header-start">
          {onBack && <IconButton icon="back" label={t('column.back')} onClick={onBack} size="lg" />}
        </div>
        <button type="button" class="column__title" onClick={scrollTop}>
          {icon && !onBack && headerAlign === 'start' && <Icon name={icon} className="icon--lg" />}
          <span class="column__title-text">{title}</span>
        </button>
        <div class="column__header-actions">
          {headerActions}
          {hasPanel && (
            <IconButton
              icon="tune"
              size="lg"
              label={t('column.settings')}
              active={showSettings}
              aria-expanded={showSettings}
              onClick={() => setShowSettings((v) => !v)}
            />
          )}
        </div>
      </header>
      {hasPanel && showSettings && (
        <div class="column__settings">
          {settings}
          {layout && (
            <div class="column__layout-controls">
              {layout.pinned ? (
                <>
                  <IconButton icon="left" label={t('column.moveLeft')} onClick={layout.onMoveLeft} disabled={!layout.onMoveLeft} />
                  <IconButton icon="right" label={t('column.moveRight')} onClick={layout.onMoveRight} disabled={!layout.onMoveRight} />
                  <button type="button" class="column__layout-button" onClick={layout.onRemove}>
                    <Icon name="close" className="icon--sm" /> {t('column.unpin')}
                  </button>
                </>
              ) : (
                <button type="button" class="column__layout-button" onClick={layout.onPin}>
                  <Icon name="pin" className="icon--sm" /> {t('column.pin')}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      <div class="column__body" ref={bodyRef}>
        <ColumnContext.Provider value={{ scrollRef }}>{children}</ColumnContext.Provider>
      </div>
    </section>
  );
}

/** Simple message shown in an empty column. */
export function ColumnEmpty({ children }) {
  return <div class="column__empty">{children}</div>;
}
