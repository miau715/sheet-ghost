import { Fragment } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ModalHost, confirmDialog } from '../components/Dialog.jsx';
import { ToastHost } from '../components/Toast.jsx';
import { HoverCardHost } from '../components/HoverCard.jsx';
import { CountBadge } from '../components/CountBadge.jsx';
import { installHotkeys } from './hotkeys.jsx';
import { Icon, loadIconSet, iconSetReady } from '../components/Icon.jsx';
import { Loading } from '../components/LoadMore.jsx';
import { useStore, createStore } from '../lib/store.js';
import { useRoute, matchRoute, navigate, pathServerHost, currentPath, postOfPath } from '../lib/router.js';
import { viewportKind } from '../lib/viewport.js';
import { t, setWording, setLanguage } from '../lib/i18n.js';
import { sessionStore, startSession, startGuest, setSignInPrompt, showSignIn } from '../store/session.js';
import { appearanceStore } from '../store/appearance.js';
import { layoutStore, addColumn, removeColumn, moveColumn, sameColumn, setColumnWidth, COLUMN_WIDTH_MIN, COLUMN_WIDTH_MAX, chooseSinglePanel, mergePanels, panelHasCompose, panelIsEmpty } from '../store/layout.js';
import { ColumnResizeHandle } from '../components/ColumnResizeHandle.jsx';
import { notificationsUnread, watchNotifications } from '../store/notifications.js';
import { watchAnnouncements } from '../store/announcements.js';
import { completeLoginIfCallback, loadSession } from '../api/auth.js';
import { COLUMN_TYPES, ROUTES } from './columns.js';
import { SidePanel, opensLayoutDialog } from './SidePanel.jsx';
import { openComposeDialog } from './ComposeDialog.jsx';
import { setComposeDialogOpener, openComposer, hasUnsavedDraft } from '../store/compose.js';
import { Login } from './Login.jsx';
import { visitorTarget } from '../store/originalPost.js';
import { GuestLayout } from './GuestLayout.jsx';
import { ComposeDock } from './ComposeDock.jsx';
import { installComposePrompts } from './compose-prompts.js';
import './App.css';

function useViewport() {
  const [vp, setVp] = useState(viewportKind);
  useEffect(() => {
    const on = () => setVp(viewportKind());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

function routeToColumn(path) {
  // "#/https://other.social/@bob/123": a link to look up.
  if (/^\/https?:\/\//i.test(path)) return { type: 'remote', params: { url: path.slice(1) } };
  const m = matchRoute(ROUTES, path);
  if (!m) return { type: 'home', params: {} };
  const params = { ...(m.route.params || {}), ...m.params };
  if (params.server) {
    // Paths with this server in front are its own; another server's are looked up here.
    const { server } = params;
    delete params.server;
    if (server !== pathServerHost()) {
      const rest = path.split('?')[0].split('/').slice(3).filter(Boolean).join('/');
      return { type: 'remote', params: { server, acct: params.acct, statusId: params.statusId, rest: rest && !params.statusId ? `/${rest}` : '' } };
    }
  }
  if (m.route.type === 'search') Object.assign(params, { q: m.query.q || '', type: m.query.type || 'all' });
  return { type: m.route.type, params };
}

/** Pages a guest can read: profiles and posts with their server in front, and links to look up. */
const GUEST_TYPES = ['status', 'account', 'followers'];
function guestServerFor(path) {
  if (/^\/https?:\/\//i.test(path)) {
    try { return new URL(path.slice(1)).host.toLowerCase(); } catch { return null; }
  }
  const m = matchRoute(ROUTES, path);
  return m && GUEST_TYPES.includes(m.route.type) ? m.params.server || null : null;
}

// Something only a signed-in account can do: offer to sign in, once at a time.
let promptOpen = false;
setSignInPrompt(async () => {
  if (promptOpen) return;
  promptOpen = true;
  const ok = await confirmDialog({ title: t('guest.promptTitle'), message: t('guest.promptMessage'), confirmLabel: t('guest.signIn'), danger: false });
  promptOpen = false;
  if (ok) showSignIn();
});

/**
 * Someone with no sign-in saved in this browser (and not just back from signing in): a shared
 * address of this app should not keep them here, so posts send them to the original.
 */
const VISITOR = !loadSession() && !/[?&](code|error)=/.test(location.search);

/**
 * For a visitor on a post's address: 'checking' while its original is looked up (the page then
 * leaves), 'failed' when there is none to go to; null otherwise.
 */
function useVisitorRedirect(path) {
  const post = VISITOR ? postOfPath(path) : null;
  const [failed, setFailed] = useState(null); // the path that could not be sent anywhere
  useEffect(() => {
    if (!post) return undefined;
    let live = true;
    visitorTarget(post).then((url) => {
      if (!live) return;
      if (url) location.replace(url); // no history entry: "back" does not come here again
      else setFailed(path);
    });
    return () => { live = false; };
  }, [post && path]);
  if (!post) return null;
  return failed === path ? 'failed' : 'checking';
}

function GuestPage({ path, server }) {
  let routed = routeToColumn(path);
  // Guests are sent away from posts; one that could not be is explained, with its original link.
  if (routed.type === 'status') routed = { type: 'remote', params: { server: pathServerHost(), acct: routed.params.acct, statusId: routed.params.statusId, rest: '' } };
  const def = COLUMN_TYPES[routed.type];
  return (
    <GuestLayout server={server}>
      <RenderColumn
        key={`${routed.type}:${JSON.stringify(routed.params)}`}
        column={{ id: null, ...routed }}
        frame={{ onBack: def?.back && history.length > 1 ? () => history.back() : undefined, pageScroll: true }}
      />
    </GuestLayout>
  );
}

const goBack = () => (history.length > 1 ? history.back() : navigate('/home'));

function RenderColumn({ column, frame }) {
  const def = COLUMN_TYPES[column.type];
  if (!def) return null;
  const Component = def.component;
  return <Component column={column} frame={frame} />;
}

const LAYOUT_LINK = [{ id: 'auto-sep', type: 'separator' }, { id: 'auto-layout', type: 'layout' }];

/**
 * Which side panels to draw and with what. Desktop: every panel that has something in it.
 * Tablet: only one fits (see chooseSinglePanel); the other panel's blocks go below its own.
 * Mobile: none (the menu is a page there).
 * If none of the panels drawn leads to the appearance & layout dialog, a link to it is added,
 * so the settings can never be lost by emptying the panels.
 */
function placePanels({ left, right }, viewport) {
  let show = { left: false, right: false };
  if (viewport === 'desktop') show = { left: !panelIsEmpty(left), right: !panelIsEmpty(right) };
  else if (viewport === 'tablet') {
    const one = chooseSinglePanel({ left, right });
    show = { left: one === 'left', right: one === 'right' };
  }
  const out = { left: show.left ? left : null, right: show.right ? right : null };
  if (viewport === 'tablet') {
    if (show.left) out.left = mergePanels(left, right);
    if (show.right) out.right = mergePanels(right, left);
  }
  if (viewport !== 'mobile' && !opensLayoutDialog([...(out.left || []), ...(out.right || [])])) {
    if (out.right) out.right = [...out.right, ...LAYOUT_LINK];
    else if (out.left) out.left = [...out.left, ...LAYOUT_LINK];
    else out.right = LAYOUT_LINK;
  }
  return out;
}

/** Floating "new post" button, for when no panel on screen has the compose block. */
function ComposeFab() {
  return (
    <button type="button" class="layout-fab" onClick={openComposer} aria-label={t('compose.newPost')} title={t('compose.newPost')}>
      <Icon name="compose" className="icon--lg" />
    </button>
  );
}

/**
 * Asks the layout to scroll the current page's column back to the top: a link to the page that
 * is already open was clicked (Home while on Home, as in Mastodon).
 */
const scrollToTopRequests = createStore(0);
function onSamePageLink(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = e.target.closest?.('a[href^="#"]');
  // Compared as paths: an address with no hash at all is Home too.
  if (link && link.getAttribute('href').slice(1) === currentPath()) scrollToTopRequests.set((n) => n + 1);
}

function SingleLayout({ path, viewport }) {
  const panels = useStore(layoutStore, (l) => l.panels);
  const width = useStore(layoutStore, (l) => l.singleWidth);
  const navStyle = useStore(appearanceStore, (a) => a.navStyle);
  const column = routeToColumn(path);
  const def = COLUMN_TYPES[column.type];
  const frame = { onBack: def?.back ? goBack : undefined, pageScroll: true };
  const key = `${column.type}:${JSON.stringify(column.params)}`;
  // The page scrolls (like Mastodon 4), so a new page starts at the top.
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [key]);
  useEffect(() => scrollToTopRequests.subscribe(() => window.scrollTo(0, 0)), []);
  const { left, right } = placePanels(panels, viewport);
  const composeShown = panelHasCompose([...(left || []), ...(right || [])]);
  const cls = ['layout-single', `layout-single--${viewport}`, `layout-single--nav-${navStyle}`];
  if (left) cls.push('layout-single--has-start');
  if (right) cls.push('layout-single--has-end');
  return (
    // A post area width the user typed in is only known at run time.
    <div class={cls.join(' ')} style={width ? { '--size-single-column-max': `${width}px` } : undefined}>
      {left && (
        <aside class="layout-single__side layout-single__side--start">
          <SidePanel blocks={left} path={path} />
        </aside>
      )}
      <main class="layout-single__main">
        <RenderColumn key={key} column={{ id: null, ...column }} frame={frame} />
      </main>
      {right && (
        <aside class="layout-single__side layout-single__side--end">
          <SidePanel blocks={right} path={path} />
        </aside>
      )}
      {viewport === 'mobile' && <TabBar path={path} />}
      {!composeShown && column.type !== 'publish' && <ComposeFab />}
    </div>
  );
}

function TabBar({ path }) {
  const unread = useStore(notificationsUnread);
  const tab = (href, icon, label, active, badge) => (
    <a class={`tab-bar__item${active ? ' is-active' : ''}`} href={href} aria-current={active ? 'page' : undefined} aria-label={label}>
      <span class="tab-bar__icon">
        <CountBadge count={badge}><Icon name={icon} filled={active} className="icon--lg" /></CountBadge>
      </span>
    </a>
  );
  return (
    <nav class="tab-bar" aria-label={t('nav.label')}>
      {tab('#/home', 'home', t('column.home'), path === '/home')}
      {tab('#/explore', 'search', t('column.explore'), path.startsWith('/explore') || path.startsWith('/search'))}
      {tab('#/notifications', 'notifications', t('column.notifications'), path === '/notifications', unread)}
      {tab('#/start', 'menu', t('nav.menu'), path === '/start')}
    </nav>
  );
}

function AdvancedLayout({ path }) {
  const layout = useStore(layoutStore);
  const deck = useStore(appearanceStore, (a) => a.deck);
  const drawer = opensLayoutDialog(layout.panels.drawer) ? layout.panels.drawer : [...layout.panels.drawer, ...LAYOUT_LINK];
  const routed = routeToColumn(path);
  const pinnedMatch = layout.columns.find((c) => sameColumn(c, routed));
  const showRouted = !pinnedMatch && routed.type !== 'home' && routed.type !== 'start';
  const containerRef = useRef(null);
  const [preview, setPreview] = useState(null); // { id, width } while a column edge is being dragged

  // Bring the column for the current route into view.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const target = pinnedMatch ? el.querySelector(`[data-column-id="${pinnedMatch.id}"]`) : el.querySelector('[data-column-id="routed"]');
    target?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [path]);
  // A link to the open page: that column back to the top.
  const routedColumn = useRef(null);
  routedColumn.current = pinnedMatch ? pinnedMatch.id : 'routed';
  useEffect(() => scrollToTopRequests.subscribe(() => {
    const body = containerRef.current?.querySelector(`[data-column-id="${routedColumn.current}"] .column__body`);
    body?.scrollTo(0, 0);
  }), []);

  const def = COLUMN_TYPES[routed.type];
  return (
    <div class={`layout-advanced layout-advanced--${deck}`} ref={containerRef}>
      <div class="layout-advanced__drawer">
        <SidePanel blocks={drawer} path={path} />
      </div>
      {layout.columns.map((c, i) => {
        const width = preview?.id === c.id ? preview.width : c.width;
        return (
          <div key={c.id} class="layout-advanced__slot">
            <div
              class="layout-advanced__column"
              data-column-id={c.id}
              // A width the user dragged to is only known at run time.
              style={width ? { width: `${width}px` } : undefined}
            >
              <RenderColumn
                column={c}
                frame={{
                  layout: {
                    pinned: true,
                    onRemove: () => removeColumn(c.id),
                    onMoveLeft: i > 0 ? () => moveColumn(c.id, -1) : undefined,
                    onMoveRight: i < layout.columns.length - 1 ? () => moveColumn(c.id, 1) : undefined,
                  },
                }}
              />
            </div>
            <ColumnResizeHandle
              value={width}
              min={COLUMN_WIDTH_MIN}
              max={COLUMN_WIDTH_MAX}
              label={t('column.resize', { name: COLUMN_TYPES[c.type]?.title(c.params) || '' })}
              measure={() => containerRef.current?.querySelector(`[data-column-id="${c.id}"]`)?.offsetWidth || COLUMN_WIDTH_MIN}
              onPreview={(w) => setPreview({ id: c.id, width: w })}
              onCommit={(w) => { setPreview(null); setColumnWidth(c.id, w); }}
              onReset={() => { setPreview(null); setColumnWidth(c.id, null); }}
            />
          </div>
        );
      })}
      {showRouted && (
        <div class="layout-advanced__column" data-column-id="routed">
          <RenderColumn
            key={`${routed.type}:${JSON.stringify(routed.params)}`}
            column={{ id: null, ...routed }}
            frame={{
              onBack: def?.back ? goBack : undefined,
              layout: def?.pinnable ? { pinned: false, onPin: () => addColumn(routed.type, routed.params) } : undefined,
            }}
          />
        </div>
      )}
      {!panelHasCompose(drawer) && <ComposeFab />}
    </div>
  );
}

setComposeDialogOpener(openComposeDialog);
installComposePrompts();

export function App() {
  const session = useStore(sessionStore);
  const path = useRoute();
  const viewport = useViewport();
  const mode = useStore(layoutStore, (l) => l.mode);
  const icons = useStore(appearanceStore, (a) => a.icons);
  const wording = useStore(appearanceStore, (a) => a.wording);
  const language = useStore(appearanceStore, (a) => a.language);
  const [, setIconsLoaded] = useState(null);
  setLanguage(language);
  setWording(wording);

  // Reloading or closing the tab with a post half written: the browser asks first, as in
  // Mastodon (the draft lives only in this page).
  useEffect(() => {
    const onLeave = (e) => {
      if (!hasUnsavedDraft()) return;
      e.preventDefault();
      e.returnValue = ''; // older browsers ask only when this is set
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, []);

  useEffect(() => {
    document.addEventListener('click', onSamePageLink);
    return () => document.removeEventListener('click', onSamePageLink);
  }, []);

  useEffect(() => {
    let live = true;
    loadIconSet(icons).then(() => { if (live) setIconsLoaded(icons); });
    return () => { live = false; };
  }, [icons]);

  useEffect(() => {
    (async () => {
      try {
        const fresh = await completeLoginIfCallback();
        const stored = fresh || loadSession();
        if (!stored) {
          // Not signed in: a profile or post on a named server can still be read.
          const server = guestServerFor(currentPath());
          if (server) await startGuest(server);
          else sessionStore.set((s) => ({ ...s, status: 'signed-out' }));
          return;
        }
        await startSession(stored);
      } catch (e) {
        sessionStore.set((s) => ({ ...s, status: 'signed-out', error: e.status === 401 ? t('login.expired') : e.message }));
      }
    })();
  }, []);

  useEffect(() => {
    if (session.status !== 'ready') return undefined;
    const stopNotifications = watchNotifications();
    const stopAnnouncements = watchAnnouncements();
    return () => { stopNotifications(); stopAnnouncements(); };
  }, [session.status]);
  useEffect(() => (session.status === 'ready' ? installHotkeys() : undefined), [session.status]);

  const redirect = useVisitorRedirect(path);
  // A guest who follows a link to another server reads that server instead.
  const guestServer = session.status === 'guest' || (session.status === 'signed-out' && !session.loginRequested) ? guestServerFor(path) : null;
  useEffect(() => {
    if (guestServer && guestServer !== session.guestHost) startGuest(guestServer);
  }, [guestServer]);

  if (redirect === 'checking' || session.status === 'loading' || !iconSetReady(icons) || (guestServer && guestServer !== session.guestHost)) {
    return <div class="app-loading"><Loading /></div>;
  }
  if (session.status === 'guest' && guestServer === session.guestHost) {
    return (
      <>
        <Fragment key={`${icons}:${language}:${wording}`}>
          <GuestPage path={path} server={session.instance?.domain || session.guestHost} />
        </Fragment>
        <ModalHost />
        <ToastHost />
      </>
    );
  }
  if (session.status !== 'ready') {
    return (
      <>
        <Login error={session.error} />
        <ToastHost />
      </>
    );
  }

  // Icons and t() read the current icon set, language and wording directly, so the layout
  // is rebuilt from scratch when one changes. Open dialogs stay open.
  return (
    <>
      <Fragment key={`${icons}:${language}:${wording}`}>
        {mode === 'advanced' && viewport !== 'mobile' ? <AdvancedLayout path={path} /> : <SingleLayout path={path} viewport={viewport} />}
      </Fragment>
      {viewport !== 'mobile' && <ComposeDock />}
      <ModalHost />
      <HoverCardHost />
      <ToastHost />
    </>
  );
}
