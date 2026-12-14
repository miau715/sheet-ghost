// Add an account to (or remove it from) the user's lists.
import { useEffect, useState } from 'preact/hooks';
import { Dialog } from '../components/Dialog.jsx';
import { Check } from '../components/Form.jsx';
import { Loading } from '../components/LoadMore.jsx';
import { toast } from '../components/Toast.jsx';
import { api } from '../store/session.js';
import { t } from '../lib/i18n.js';
import './dialogs.css';

export function AddToListDialog({ account, onClose }) {
  const [lists, setLists] = useState(null);
  const [member, setMember] = useState(new Set());
  useEffect(() => {
    Promise.all([api().get('/api/v1/lists'), api().get(`/api/v1/accounts/${account.id}/lists`)])
      .then(([all, mine]) => { setLists(all); setMember(new Set(mine.map((l) => l.id))); })
      .catch((e) => toast(e.message, 'error'));
  }, [account.id]);

  const toggle = async (list, on) => {
    try {
      if (on) await api().post(`/api/v1/lists/${list.id}/accounts`, { account_ids: [account.id] });
      else await api().del(`/api/v1/lists/${list.id}/accounts`, { account_ids: [account.id] });
      setMember((m) => { const n = new Set(m); if (on) n.add(list.id); else n.delete(list.id); return n; });
    } catch (e) {
      toast(e.status === 422 ? t('lists.mustFollow') : e.message, 'error');
    }
  };

  return (
    <Dialog title={t('account.addToList')} onClose={onClose}>
      {!lists && <Loading />}
      {lists && !lists.length && <p class="dialog-form__empty">{t('lists.none')}</p>}
      {lists && (
        <div class="dialog-form">
          {lists.map((l) => <Check key={l.id} checked={member.has(l.id)} onChange={(on) => toggle(l, on)} label={l.title} />)}
        </div>
      )}
    </Dialog>
  );
}
