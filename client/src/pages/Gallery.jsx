import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import PageData from '../components/PageData.jsx';
import { FormError } from '../components/Field.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useApi } from '../hooks/useApi.js';
import { useForm } from '../hooks/useForm.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useStartPayment } from '../hooks/useStartPayment.js';
import { formatVnd } from '../lib/format.js';
import AuthImage from '../components/AuthImage.jsx';

// Choose photos: no more than the package allows (the limit comes from the API).
function Picker({ b, g, photos }) {
  const readOnly = b.status !== 'Đã đặt lịch';
  const form = useForm({
    initial: { photoIds: g.photos.filter((p) => p.selected).map((p) => p.id) },
    validate: (v) => (v.photoIds.length > g.maxPhotos ? { photoIds: `Chỉ được chọn tối đa ${g.maxPhotos} ảnh.` } : {}),
    onSubmit: async (v) => {
      const r = await api(`/api/bookings/${b.id}/selection`, { method: 'PUT', body: { photoIds: v.photoIds } });
      photos.setData({ bookingId: r.bookingId, maxPhotos: r.maxPhotos, photos: r.photos });
    },
  });
  const ids = form.values.photoIds;
  const toggle = (id) => form.setValue('photoIds', ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const error = form.errors.photoIds;

  return (
    <form ref={form.formRef} className="stack" onSubmit={form.handleSubmit} noValidate>
      <fieldset
        className="stack"
        aria-describedby={error ? 'photo-error' : undefined}
        aria-invalid={error ? 'true' : undefined}
        tabIndex={error ? -1 : undefined}
      >
        <legend>
          Đã chọn {ids.length}/{g.maxPhotos} ảnh
        </legend>
        <ul className="photo-grid">
          {g.photos.map((p) => (
            <li key={p.id}>
              <figure>
                <AuthImage src={p.url} alt={p.title} />
                <label className="check">
                  <input
                    type="checkbox"
                    checked={ids.includes(p.id)}
                    disabled={readOnly}
                    onChange={() => toggle(p.id)}
                  />
                  <span>Chọn {p.title}</span>
                </label>
              </figure>
            </li>
          ))}
        </ul>
        {error ? (
          <p id="photo-error" className="field__error">
            <strong>Lỗi:</strong> {error}
          </p>
        ) : null}
      </fieldset>
      <FormError message={form.formError} />
      {readOnly ? (
        <p className="note">Booking này không còn cho đổi lựa chọn ảnh.</p>
      ) : (
        <p>
          <button type="submit" className="btn" disabled={form.submitting}>
            Lưu lựa chọn
          </button>
        </p>
      )}
    </form>
  );
}

function Checklist({ b, g }) {
  const selected = g.photos.filter((p) => p.selected).length;
  const items = [
    ['Đã chọn ít nhất một ảnh', selected > 0],
    ['Đã thanh toán phần còn lại 70%', b.remaining.status === 'Đã thanh toán'],
    ['Studio đã gửi liên kết ảnh', Boolean(b.finalLink)],
  ];
  return (
    <ul className="plain-list">
      {items.map(([text, ok]) => (
        <li key={text}>
          {text}: <strong>{ok ? 'đã xong' : 'chưa xong'}</strong>
        </li>
      ))}
    </ul>
  );
}

function Body({ b, booking, g, photos }) {
  const pay = useStartPayment(b.id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const receive = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await api(`/api/bookings/${b.id}/receive`, { method: 'POST' });
      booking.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  if (b.status === 'Chờ cọc 30%') {
    return (
      <div className="alert stack">
        <p>Bạn cần đặt cọc 30% trước. Sau khi studio gửi ảnh xem trước, bạn sẽ chọn ảnh ở trang này.</p>
        <p>
          <Link className="btn" to={`/my-bookings/${b.id}`}>
            Về booking để đặt cọc
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <section className="stack" aria-labelledby="pick-title">
        <h2 id="pick-title">Chọn ảnh</h2>
        {g.photos.length === 0 ? (
          <p className="note">Studio chưa gửi ảnh xem trước. Bạn sẽ chọn ảnh ở đây khi có ảnh.</p>
        ) : (
          <Picker b={b} g={g} photos={photos} />
        )}
      </section>

      <section className="stack" aria-labelledby="remain-title">
        <h2 id="remain-title">Thanh toán phần còn lại</h2>
        <p>
          Phần còn lại 70%: {formatVnd(b.remaining.amount)} <StatusBadge status={b.remaining.status} />
        </p>
        {b.remaining.status !== 'Đã thanh toán' && b.status === 'Đã đặt lịch' ? (
          <>
            <p>
              <button type="button" className="btn" disabled={pay.busy} onClick={() => pay.start('remaining')}>
                Thanh toán phần còn lại 70%
              </button>
            </p>
            {pay.error ? (
              <p role="alert" className="alert">
                {pay.error}
              </p>
            ) : null}
          </>
        ) : null}
      </section>

      <section className="stack" aria-labelledby="receive-title">
        <h2 id="receive-title">Nhận ảnh</h2>
        {b.status === 'Hoàn thành' ? (
          <div className="panel panel--primary stack" role="status">
            <p>
              <strong>Bạn đã nhận ảnh.</strong> Booking đã hoàn thành.
            </p>
            {b.finalLink ? (
              <p>
                <a href={b.finalLink} target="_blank" rel="noreferrer">
                  Mở ảnh đã chỉnh (liên kết của studio)
                </a>
              </p>
            ) : null}
          </div>
        ) : (
          <>
            <p>Để nhận ảnh cần:</p>
            <Checklist b={b} g={g} />
            {error ? (
              <p role="alert" className="alert">
                {error}
              </p>
            ) : null}
            <p>
              <button type="button" className="btn" disabled={busy} onClick={receive}>
                Nhận ảnh
              </button>
            </p>
          </>
        )}
      </section>
    </div>
  );
}

// G9: choose photos, pay the remaining 70%, receive the photos.
export default function Gallery() {
  const { id } = useParams();
  usePageTitle(`Ảnh của booking ${id}`);
  const booking = useApi(`/api/bookings/${id}`);
  const photos = useApi(`/api/bookings/${id}/photos`);
  return (
    <div className="stack-lg">
      <p>
        <Link to={`/my-bookings/${id}`}>Quay lại booking {id}</Link>
      </p>
      <h1>Ảnh của booking {id}</h1>
      <PageData requests={[booking, photos]}>
        {() => <Body b={booking.data} booking={booking} g={photos.data} photos={photos} />}
      </PageData>
    </div>
  );
}
