import { Link } from 'react-router-dom';
import DataState from '../components/DataState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDate, formatVnd } from '../lib/format.js';

// G2, G7: the customer's home, "Lịch chụp của tôi".
export default function MyBookings() {
  usePageTitle('Lịch chụp của tôi');
  const list = useApi('/api/bookings');
  return (
    <div className="stack-lg">
      <h1>Lịch chụp của tôi</h1>
      <DataState request={list} empty="Bạn chưa có booking nào. Nhắn cho studio ở mục Trò chuyện để đặt lịch.">
        {(items) => (
          <ul className="card-grid">
            {items.map((b) => (
              <li key={b.id} className="card stack">
                <h2>
                  <Link to={`/my-bookings/${b.id}`}>Booking {b.id}</Link>
                </h2>
                <div className="row">
                  <StatusBadge status={b.status} />
                  <StatusBadge status={b.paymentStatus} />
                </div>
                <p>
                  {b.package.name}, {b.shootType}
                </p>
                <p className="note">Ngày chụp: {formatDate(b.date)}</p>
                <p className="price">{formatVnd(b.price)}</p>
              </li>
            ))}
          </ul>
        )}
      </DataState>
      <p>
        <Link to="/chat">Nhắn cho studio</Link>
      </p>
    </div>
  );
}
