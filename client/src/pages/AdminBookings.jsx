import { Link } from 'react-router-dom';
import DataState from '../components/DataState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDate, formatVnd } from '../lib/format.js';

// G10: every booking, for the admin.
export default function AdminBookings() {
  usePageTitle('Booking');
  const list = useApi('/api/bookings');
  return (
    <div className="stack-lg">
      <h1>Booking</h1>
      <DataState request={list} empty="Chưa có booking nào.">
        {(items) => (
          <ul className="card-grid">
            {items.map((b) => (
              <li key={b.id} className="card stack">
                <h2>
                  <Link to={`/admin/bookings/${b.id}`}>Booking {b.id}</Link>
                </h2>
                <div className="row">
                  <StatusBadge status={b.status} />
                  <StatusBadge status={b.paymentStatus} />
                </div>
                <p>
                  {b.customer.name}: {b.package.name}
                </p>
                <p className="note">Ngày chụp: {formatDate(b.date)}</p>
                <p className="price">{formatVnd(b.price)}</p>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </div>
  );
}
