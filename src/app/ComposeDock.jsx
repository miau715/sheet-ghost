// The compose dialog minimised: with a draft and the dialog closed, a bar at the corner of the
// screen brings the draft back, as in Mastodon. Its close button deletes the draft, after asking.
import { useStore } from '../lib/store.js';
import { composeStore, composeVisible, hasDraft, resumeDraft, resetCompose } from '../store/compose.js';
import { IconButton } from '../components/Button.jsx';
import { Icon } from '../components/Icon.jsx';
import { t } from '../lib/i18n.js';
import { confirmDiscardDraft } from './compose-prompts.js';
import './ComposeDock.css';

export function ComposeDock() {
  const draft = useStore(composeStore, hasDraft);
  const formOnScreen = useStore(composeVisible) > 0;
  if (!draft || formOnScreen) return null;
  const discard = async () => {
    if ((await confirmDiscardDraft()) === true) resetCompose();
  };
  return (
    <div class="compose-dock">
      <button type="button" class="compose-dock__open" onClick={resumeDraft} aria-label={t('compose.draft.open')} title={t('compose.draft.open')}>
        <Icon name="compose" />
        <span class="compose-dock__title">{t('compose.title')}</span>
      </button>
      <IconButton icon="close" label={t('compose.draft.discard')} onClick={discard} />
    </div>
  );
}
