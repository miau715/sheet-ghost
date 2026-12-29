import { useState } from 'preact/hooks';
import { useStore } from '../lib/store.js';
import { sessionStore } from '../store/session.js';
import { useStatus } from '../store/entities.js';
import { AltBadge, MediaCover, MediaThumb, mediaVisibleAtFirst, openMediaViewer } from './MediaGallery.jsx';
import './MediaWall.css';

/**
 * The media of a list of posts as a grid of square tiles, as the Media tab of a profile in
 * Mastodon: every attachment its own tile, newest first. A tile opens the viewer with its
 * post's buttons. ids: post ids.
 */
export function MediaWall({ ids }) {
  const pref = useStore(sessionStore, (s) => s.preferences?.['reading:expand:media']);
  return (
    <div class="media-wall">
      {ids.map((id) => <PostTiles key={id} id={id} pref={pref} />)}
    </div>
  );
}

function PostTiles({ id, pref }) {
  const wrapper = useStatus(id);
  const status = wrapper?.reblog || wrapper;
  if (!status?.media_attachments?.length) return null;
  return status.media_attachments.map((m, i) => (
    <MediaTile key={m.id} media={m} index={i} status={status} visibleAtFirst={mediaVisibleAtFirst(status.sensitive, pref)} />
  ));
}

function MediaTile({ media: m, index, status, visibleAtFirst }) {
  const [visible, setVisible] = useState(visibleAtFirst);
  return (
    <div class="media-gallery__item media-wall__tile">
      <MediaThumb media={m} hidden={!visible} tile onOpen={() => openMediaViewer(status.media_attachments, index, status.id)} />
      {visible && m.type === 'image' && m.description && <AltBadge description={m.description} />}
      {!visible && <MediaCover sensitive={status.sensitive} onShow={() => setVisible(true)} compact />}
    </div>
  );
}
