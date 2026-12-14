// Previous versions of an edited post.
import { useEffect, useState } from 'preact/hooks';
import { Dialog } from '../components/Dialog.jsx';
import { Loading } from '../components/LoadMore.jsx';
import { renderContent, emojifyText } from '../lib/html.js';
import { fullDate } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { api } from '../store/session.js';
import './dialogs.css';

export function EditHistoryDialog({ status, onClose }) {
  const [versions, setVersions] = useState(null);
  useEffect(() => {
    api().get(`/api/v1/statuses/${status.id}/history`).then((v) => setVersions(v.reverse())).catch(() => setVersions([]));
  }, [status.id]);
  return (
    <Dialog title={t('status.editHistory')} size="wide" onClose={onClose}>
      {!versions && <Loading />}
      {versions && (
        <ol class="edit-history">
          {versions.map((v, i) => (
            <li key={v.created_at} class="edit-history__item">
              <div class="edit-history__date">
                {i === versions.length - 1 ? t('status.original') : t('status.editedAt', { date: '' })} {fullDate(v.created_at)}
              </div>
              {v.spoiler_text && <div class="edit-history__spoiler" dangerouslySetInnerHTML={{ __html: emojifyText(v.spoiler_text, v.emojis) }} />}
              <div class="rich-text" dangerouslySetInnerHTML={{ __html: renderContent(v.content, { emojis: v.emojis }) }} />
            </li>
          ))}
        </ol>
      )}
    </Dialog>
  );
}
