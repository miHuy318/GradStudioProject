import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import PageData from '../components/PageData.jsx';
import { FormError, TextField } from '../components/Field.jsx';
import BookingSummary from '../components/BookingSummary.jsx';
import ScheduleForm, { valuesFromBooking } from '../components/admin/ScheduleForm.jsx';
import { useApi } from '../hooks/useApi.js';
import { useForm } from '../hooks/useForm.js';
import { usePageTitle } from '../hooks/usePageTitle.js';

function ChangeTime({ b, resources, onBooking }) {
  const open = b.status === 'Chờ cọc 30%' || b.status === 'Đã đặt lịch';
  const save = async (date, slots) => {
    onBooking(await api(`/api/bookings/${b.id}`, { method: 'PATCH', body: { date, slots } }));
  };
  return (
    <section className="stack" aria-labelledby="time-title">
      <h2 id="time-title">Đổi giờ chụp</h2>
      {resources.staff.length === 0 || resources.rooms.length === 0 ? (
        <p className="note">Chưa có nhân viên hoặc phòng để xếp lịch.</p>
      ) : (
        <ScheduleForm
          key={`${b.date}-${JSON.stringify(b.slots)}`}
          initial={valuesFromBooking(b, resources.staff, resources.rooms)}
          staff={resources.staff}
          rooms={resources.rooms}
          submitLabel="Lưu giờ mới"
          locked={!open}
          lockedNote="Booking đã hoàn thành hoặc đã hủy nên không đổi giờ được."
          ignoreBookingId={b.id}
          onSubmit={save}
        />
      )}
    </section>
  );
}

function FinalLink({ b, onBooking }) {
  const [saved, setSaved] = useState(false);
  const form = useForm({
    initial: { url: b.finalLink || '' },
    validate: (v) => {
      const url = v.url.trim();
      if (!url) return { url: 'Nhập địa chỉ ảnh đã chỉnh.' };
      if (!url.startsWith('https://')) return { url: 'Nhập địa chỉ bắt đầu bằng https://.' };
      if (url.length > 500) return { url: 'Địa chỉ tối đa 500 ký tự.' };
      return {};
    },
    onSubmit: async (v) => {
      setSaved(false);
      onBooking(await api(`/api/bookings/${b.id}/final-link`, { method: 'PUT', body: { url: v.url.trim() } }));
      setSaved(true);
    },
  });
  return (
    <section className="stack" aria-labelledby="link-title">
      <h2 id="link-title">Liên kết ảnh đã chỉnh</h2>
      <p className="note">Khách chỉ thấy liên kết và bấm Nhận ảnh sau khi đã trả đủ 70% còn lại.</p>
      <form ref={form.formRef} className="stack" onSubmit={form.handleSubmit} noValidate>
        <TextField label="Địa chỉ ảnh đã chỉnh" type="url" error={form.errors.url} {...form.bind('url')} />
        <FormError message={form.formError} />
        {saved ? <p role="status">Đã lưu liên kết.</p> : null}
        <p>
          <button type="submit" className="btn" disabled={form.submitting || b.status === 'Đã hủy'}>
            Lưu liên kết
          </button>
        </p>
      </form>
    </section>
  );
}

function Cancel({ b, onBooking }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (b.status !== 'Chờ cọc 30%' && b.status !== 'Đã đặt lịch') return null;
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      onBooking(await api(`/api/bookings/${b.id}/cancel`, { method: 'POST' }));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <section className="stack" aria-labelledby="cancel-title">
      <h2 id="cancel-title">Hủy booking</h2>
      {asking ? (
        <div className="alert stack">
          <p>Hủy booking {b.id}? Lịch và công việc đã giao sẽ được trả lại. Hệ thống này không hoàn tiền.</p>
          <div className="row">
            <button type="button" className="btn" disabled={busy} onClick={confirm}>
              Xác nhận hủy
            </button>
            <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => setAsking(false)}>
              Không hủy
            </button>
          </div>
        </div>
      ) : (
        <p>
          <button type="button" className="btn btn--secondary" onClick={() => setAsking(true)}>
            Hủy booking
          </button>
        </p>
      )}
      <FormError message={error} />
    </section>
  );
}

// G10: one booking for the admin: change the time, cancel, set the final link.
export default function AdminBookingDetail() {
  const { id } = useParams();
  usePageTitle(`Booking ${id}`);
  const booking = useApi(`/api/bookings/${id}`);
  const resources = useApi('/api/resources');
  return (
    <div className="stack-lg">
      <p>
        <Link to="/admin/bookings">Quay lại danh sách booking</Link>
      </p>
      <h1>Booking {id}</h1>
      <PageData requests={[booking, resources]}>
        {() => (
          <>
            <BookingSummary b={booking.data} admin />
            {booking.data.conversationId ? (
              <p>
                <Link to={`/admin/conversations/${booking.data.conversationId}`}>Mở cuộc trò chuyện</Link>
              </p>
            ) : null}
            <ChangeTime b={booking.data} resources={resources.data} onBooking={booking.setData} />
            <FinalLink b={booking.data} onBooking={booking.setData} />
            <Cancel b={booking.data} onBooking={booking.setData} />
          </>
        )}
      </PageData>
    </div>
  );
}
