import { Link } from 'react-router-dom';
import DataState from '../components/DataState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePolling } from '../hooks/usePolling.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDateTime } from '../lib/format.js';

// G4: the admin's list of conversations with their statuses.
export default function AdminInbox() {
  usePageTitle('Hội thoại');
  const list = useApi('/api/conversations');
  usePolling(list.refresh, 10000, list.status === 'ready');
  return (
    <div className="stack-lg">
      <h1>Hội thoại với khách</h1>
      <DataState request={list} empty="Chưa có cuộc trò chuyện nào.">
        {(items) => (
          <ul className="conv-list">
            {items.map((i) => (
              <li key={i.id} className="conv">
                <div className="conv__body">
                  <Link to={`/admin/conversations/${i.id}`}>
                    {i.customer.name} ({i.id})
                  </Link>
                  <StatusBadge status={i.status} />
                  {i.shootType ? <span className="note">Loại chụp: {i.shootType}</span> : null}
                  <span>{i.lastMessage.text}</span>
                  <span className="note">
                    {i.lastMessage.senderName}, {formatDateTime(i.lastMessage.sentAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </div>
  );
}
