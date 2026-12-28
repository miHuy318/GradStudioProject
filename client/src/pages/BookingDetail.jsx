import { Link, useParams } from 'react-router-dom';
import DataState from '../components/DataState.jsx';
import BookingSummary from '../components/BookingSummary.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useStartPayment } from '../hooks/useStartPayment.js';

function Actions({ b }) {
  const pay = useStartPayment(b.id);
  return (
    <div className="stack">
      {b.status === 'Chờ cọc 30%' ? (
        <>
          <p>
            <button type="button" className="btn" disabled={pay.busy} onClick={() => pay.start('deposit')}>
              Thanh toán cọc 30%
            </button>
          </p>
          {pay.error ? (
            <p role="alert" className="alert">
              {pay.error}
            </p>
          ) : null}
        </>
      ) : null}
      {b.status === 'Đã đặt lịch' || b.status === 'Hoàn thành' ? (
        <p>
          <Link className="btn btn--secondary" to={`/my-bookings/${b.id}/gallery`}>
            Chọn ảnh và nhận ảnh
          </Link>
        </p>
      ) : null}
      {b.finalLink ? (
        <p>
          <a href={b.finalLink} target="_blank" rel="noreferrer">
            Mở ảnh đã chỉnh (liên kết của studio)
          </a>
        </p>
      ) : null}
    </div>
  );
}

// G6, G7: one booking, and the 30% deposit.
export default function BookingDetail() {
  const { id } = useParams();
  usePageTitle(`Booking ${id}`);
  const booking = useApi(`/api/bookings/${id}`);
  return (
    <div className="stack-lg">
      <p>
        <Link to="/my-bookings">Quay lại lịch chụp của tôi</Link>
      </p>
      <h1>Booking {id}</h1>
      <DataState request={booking} isEmpty={() => false}>
        {(b) => (
          <>
            <BookingSummary b={b} />
            <Actions b={b} />
          </>
        )}
      </DataState>
    </div>
  );
}
