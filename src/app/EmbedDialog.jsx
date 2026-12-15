// The HTML code that embeds a public post in another web page, from the server's oEmbed endpoint.
import { useEffect, useState } from 'preact/hooks';
import { Button } from '../components/Button.jsx';
import { Dialog } from '../components/Dialog.jsx';
import { Field, Textarea } from '../components/Form.jsx';
import { Loading } from '../components/LoadMore.jsx';
import { toast } from '../components/Toast.jsx';
import { t } from '../lib/i18n.js';
import { api } from '../store/session.js';

export function EmbedDialog({ status, onClose }) {
  const [html, setHtml] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api().get('/api/oembed', { url: status.url }).then((r) => setHtml(r.html), () => setFailed(true));
  }, [status.id]);
  const copy = () => navigator.clipboard?.writeText(html).then(() => toast(t('embed.copied')));
  return (
    <Dialog
      title={t('embed.title')}
      size="wide"
      onClose={onClose}
      footer={html && <Button icon="copy" onClick={copy}>{t('embed.copy')}</Button>}
    >
      {!html && !failed && <Loading />}
      {failed && <p>{t('error.loadFailed')}</p>}
      {html && (
        <Field label={t('embed.label')} hint={t('embed.hint')} id="embed-code">
          <Textarea id="embed-code" value={html} readOnly rows={6} onFocus={(e) => e.currentTarget.select()} />
        </Field>
      )}
    </Dialog>
  );
}
