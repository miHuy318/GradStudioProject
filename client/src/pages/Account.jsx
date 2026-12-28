import { Link } from 'react-router-dom';
import DataState from '../components/DataState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDateTime } from '../lib/format.js';

const CHANNELS = { email: 'E-mail', app: 'Trong ứng dụng' };

// G7: the customer's reminders, when they go out, where, and the e-mail status.
export default function Account() {
  usePageTitle('Nhắc lịch');
  const list = useApi('/api/reminders');
  return (
    <div className="stack-lg">
      <h1>Nhắc lịch</h1>
      <DataState request={list} empty="Chưa có nhắc lịch nào. Nhắc lịch xuất hiện sau khi bạn đặt cọc thành công.">
        {(items) => (
          <ul className="card-grid">
            {items.map((r) => (
              <li key={r.id} className="card stack">
                <p>{r.label}</p>
                <p className="note">
                  Gửi lúc {formatDateTime(r.sendAt)}, qua {r.channels.map((c) => CHANNELS[c] || c).join(' và ')}
                </p>
                <p>
                  Trạng thái e-mail: <StatusBadge status={r.emailStatus} />
                </p>
                <p className="note">
                  Booking <Link to={`/my-bookings/${r.bookingId}`}>{r.bookingId}</Link>
                </p>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </div>
  );
}
