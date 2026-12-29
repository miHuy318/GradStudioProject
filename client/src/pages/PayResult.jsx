import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import { useStartPayment } from '../hooks/useStartPayment.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatVnd } from '../lib/format.js';

const KIND_LABELS = { deposit: 'Cọc 30%', remaining: 'Phần còn lại 70%' };

function Retry({ payment }) {
  const retry = useStartPayment(payment.bookingId);
  return (
    <div className="stack">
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
  );
}

// The page the payment gateway sends the customer back to (the return address in VNP_RETURN_URL).
// It does not decide anything: it hands the address' query string, exactly as it came, to the server,
// which checks the gateway's signature and answers what happened (06-payments.md).
export default function PayResult() {
  usePageTitle('Kết quả thanh toán');
  const { search } = useLocation();
  const [state, setState] = useState(search ? { status: 'loading' } : { status: 'empty' });
  const sent = useRef(false);

  const report = async () => {
    setState({ status: 'loading' });
    try {
      setState({
        status: 'done',
        result: await api('/api/payments/result', { method: 'POST', body: { query: search } }),
      });
    } catch (e) {
      setState({ status: 'error', error: e });
    }
  };

  // The exhaustive-deps rule is switched off on the closing line on purpose: this runs once when the page
  // opens (the `sent` ref guards it) and `search` and `report` do not change while the page is shown.
  useEffect(() => {
    if (!search || sent.current) return;
    sent.current = true; // the same result sent twice is harmless, but once is enough
    report();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack-lg">
      <h1>Kết quả thanh toán</h1>
      {state.status === 'empty' ? (
        <div className="alert stack" role="status">
          <p>Trang này chỉ hiện kết quả sau khi bạn thanh toán ở cổng thanh toán.</p>
          <p>
            <Link className="btn" to="/my-bookings">
              Về lịch chụp của tôi
            </Link>
          </p>
        </div>
      ) : null}
      {state.status === 'loading' ? (
        <p role="status" className="note">
          Đang xác nhận kết quả với máy chủ…
        </p>
      ) : null}
      {state.status === 'error' ? (
        <div role="alert" className="alert stack">
          <p>{state.error.message}</p>
          <div className="row">
            {state.error.code === 'network' || state.error.status >= 500 ? (
              <button type="button" className="btn" onClick={report}>
                Thử lại
              </button>
            ) : null}
            <Link className="btn btn--secondary" to="/my-bookings">
              Về lịch chụp của tôi
            </Link>
          </div>
        </div>
      ) : null}
      {state.status === 'done' ? <Result r={state.result} /> : null}
    </div>
  );
}

function Result({ r }) {
  const { payment, booking } = r;
  return (
    <div className="stack">
      <dl className="price-list">
        <dt>Booking</dt>
        <dd>{payment.bookingId}</dd>
        <dt>Khoản thanh toán</dt>
        <dd>{KIND_LABELS[payment.kind]}</dd>
        <dt>Số tiền</dt>
        <dd>{formatVnd(payment.amount)}</dd>
      </dl>
      {payment.status === 'succeeded' ? (
        <div className="panel panel--primary stack" role="status">
          <p>
            <strong>Thanh toán thành công.</strong>{' '}
            {payment.kind === 'deposit'
              ? `Booking ${booking.id} đã chuyển sang ${booking.status} và lịch đã được giữ cho bạn.`
              : 'Bạn đã thanh toán đủ. Quay lại trang chọn ảnh để nhận ảnh.'}
          </p>
          <p>
            <Link
              className="btn"
              to={
                payment.kind === 'deposit'
                  ? `/my-bookings/${payment.bookingId}`
                  : `/my-bookings/${payment.bookingId}/gallery`
              }
            >
              {payment.kind === 'deposit' ? `Xem booking ${payment.bookingId}` : 'Về trang chọn ảnh'}
            </Link>
          </p>
        </div>
      ) : (
        <div className="alert stack" role="status">
          <p>
            <strong>Thanh toán chưa thành công.</strong>{' '}
            {payment.kind === 'deposit'
              ? 'Booking vẫn là Chờ cọc 30% và lịch chưa được giữ. Bạn có thể thử thanh toán lại.'
              : 'Phần còn lại chưa được thanh toán. Bạn có thể thử lại.'}
          </p>
          <Retry payment={payment} />
        </div>
      )}
    </div>
  );
}
