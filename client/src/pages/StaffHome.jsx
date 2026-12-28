import { Link } from 'react-router-dom';
import DataState from '../components/DataState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDate } from '../lib/format.js';

export const KIND_LABELS = { makeup: 'Makeup', shoot: 'Chụp ảnh' };

// G8: the staff member's own jobs.
export default function StaffHome() {
  usePageTitle('Công việc của tôi');
  const jobs = useApi('/api/jobs');
  return (
    <div className="stack-lg">
      <h1>Công việc của tôi</h1>
      <DataState request={jobs} empty="Bạn chưa được giao công việc nào.">
        {(items) => (
          <ul className="card-grid">
            {items.map((j) => (
              <li key={j.id} className="card stack">
                <h2>
                  <Link to={`/staff/jobs/${j.id}`}>
                    {KIND_LABELS[j.kind]} – booking {j.bookingId}
                  </Link>
                </h2>
                <StatusBadge status={j.status} />
                <p>
                  {formatDate(j.date)}, {j.start}-{j.end}
                </p>
                <p className="note">
                  Khách: {j.customerName}. {j.shootType}
                  {j.room ? `. ${j.room.name}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </div>
  );
}
