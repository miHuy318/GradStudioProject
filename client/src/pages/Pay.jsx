import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import DataState from '../components/DataState.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useStartPayment } from '../hooks/useStartPayment.js';
import { formatVnd } from '../lib/format.js';

const KIND_LABELS = { deposit: 'Cọc 30%', remaining: 'Phần còn lại 70%' };

function Body({ pay, p }) {
  const [state, setState] = useState(null); // answer of the result call: { payment, booking }
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const retry = useStartPayment(p.bookingId);

  const payment = state ? state.payment : p;
  const kindLabel = KIND_LABELS[payment.kind];

  const report = async (outcome) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const r = await api(`/api/payments/${p.id}/result`, { method: 'POST', body: { outcome } });
      setState(r);
      pay.setData(r.payment);
    } catch (e) {
      setError(e.message);
      pay.reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <p className="alert">Đây là trang thanh toán thử. Không có tiền thật nào bị trừ.</p>
      <dl className="price-list">
        <dt>Booking</dt>
        <dd>{payment.bookingId}</dd>
        <dt>Khoản thanh toán</dt>
        <dd>{kindLabel}</dd>
        <dt>Số tiền</dt>
        <dd>{formatVnd(payment.amount)}</dd>
      </dl>

      {payment.status === 'pending' ? (
        <div className="stack">
          {error ? (
            <p role="alert" className="alert">
              {error}
            </p>
          ) : null}
          <div className="row">
            <button type="button" className="btn" disabled={busy} onClick={() => report('success')}>
              Thanh toán thành công (thử)
            </button>
            <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => report('failure')}>
              Thanh toán thất bại (thử)
            </button>
          </div>
        </div>
      ) : null}

      {payment.status === 'succeeded' ? (
        <div className="panel panel--primary stack" role="status">
          <p>
            <strong>Thanh toán thành công.</strong>{' '}
            {payment.kind === 'deposit'
              ? 'Booking đã chuyển sang Đã đặt lịch và lịch đã được giữ cho bạn.'
              : 'Bạn đã thanh toán đủ. Quay lại trang chọn ảnh để nhận ảnh.'}
          </p>
          <p>
            <Link className="btn" to={payment.kind === 'deposit' ? `/my-bookings/${payment.bookingId}` : `/my-bookings/${payment.bookingId}/gallery`}>
              {payment.kind === 'deposit' ? `Xem booking ${payment.bookingId}` : 'Về trang chọn ảnh'}
            </Link>
          </p>
        </div>
      ) : null}

      {payment.status === 'failed' ? (
        <div className="alert stack" role="status">
          <p>
            <strong>Thanh toán chưa thành công.</strong>{' '}
            {payment.kind === 'deposit'
              ? 'Booking vẫn là Chờ cọc 30% và lịch chưa được giữ. Bạn có thể thử thanh toán lại.'
              : 'Phần còn lại chưa được thanh toán. Bạn có thể thử lại.'}
          </p>
          {retry.error ? <p role="alert">{retry.error}</p> : null}
          <div className="row">
            <button type="button" className="btn" disabled={retry.busy} onClick={() => retry.start(payment.kind)}>
              Thử thanh toán lại
            </button>
            <Link className="btn btn--secondary" to={`/my-bookings/${payment.bookingId}`}>
              Về booking
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// The test payment page. It exists only after a payment was started (G7, G9).
export default function Pay() {
  const { paymentId } = useParams();
  usePageTitle('Thanh toán thử');
  const pay = useApi(`/api/payments/${paymentId}`);
  return (
    <div className="stack-lg">
      <h1>Thanh toán thử</h1>
      <DataState request={pay} isEmpty={() => false}>
        {(p) => <Body pay={pay} p={p} />}
      </DataState>
      {pay.status === 'error' ? (
        <p>
          <Link to="/my-bookings">Về lịch chụp của tôi</Link>
        </p>
      ) : null}
    </div>
  );
}