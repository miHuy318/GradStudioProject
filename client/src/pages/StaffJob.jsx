import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import DataState from '../components/DataState.jsx';
import { FileField, FormError, checkImage } from '../components/Field.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useApi } from '../hooks/useApi.js';
import { useForm } from '../hooks/useForm.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDate } from '../lib/format.js';
import { KIND_LABELS } from './StaffHome.jsx';
import AuthImage from '../components/AuthImage.jsx';

const NEXT = { 'Chưa bắt đầu': 'Đang thực hiện', 'Đang thực hiện': 'Hoàn thành' };
const NEXT_LABEL = { 'Chưa bắt đầu': 'Bắt đầu công việc', 'Đang thực hiện': 'Hoàn thành công việc' };

function Advance({ job, onJob }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const next = NEXT[job.status];
  if (!next) return <p className="note">Công việc đã hoàn thành.</p>;
  const go = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      onJob(await api(`/api/jobs/${job.id}`, { method: 'PATCH', body: { status: next } }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack">
      <p>
        <button type="button" className="btn" disabled={busy} onClick={go}>
          {NEXT_LABEL[job.status]}
        </button>
      </p>
      <FormError message={error} />
    </div>
  );
}

function Previews({ bookingId, onAdded }) {
  const photos = useApi(`/api/bookings/${bookingId}/photos`);
  const form = useForm({
    initial: { file: null },
    validate: (v) => ({ file: checkImage(v.file) }),
    onSubmit: async (v) => {
      const formData = new FormData();
      formData.append('file', v.file);
      const r = await api(`/api/bookings/${bookingId}/previews`, { method: 'POST', formData });
      photos.setData({ ...photos.data, photos: [...photos.data.photos, r.photo] });
      onAdded(r.count);
      form.reset();
      if (form.formRef.current) form.formRef.current.reset();
    },
  });
  return (
    <section className="stack" aria-labelledby="previews-title">
      <h2 id="previews-title">Ảnh xem trước</h2>
      <form ref={form.formRef} className="stack" onSubmit={form.handleSubmit} noValidate>
        <FileField
          label="Thêm ảnh xem trước"
          hint="JPEG hoặc PNG, tối đa 2 MB."
          accept="image/jpeg,image/png"
          error={form.errors.file}
          onChange={(e) => form.setValue('file', e.target.files[0] || null)}
        />
        <FormError message={form.formError} />
        <p>
          <button type="submit" className="btn" disabled={form.submitting}>
            Tải ảnh lên
          </button>
        </p>
      </form>
      <DataState request={photos} empty="Chưa có ảnh xem trước.">
        {(d) =>
          d.photos.length === 0 ? (
            <p className="note">Chưa có ảnh xem trước.</p>
          ) : (
            <ul className="photo-grid">
              {d.photos.map((p) => (
                <li key={p.id}>
                  <figure>
                    <AuthImage src={p.url} alt={p.title} />
                    <figcaption>{p.title}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          )
        }
      </DataState>
    </section>
  );
}

// G8: one job. Move it one step forward; for a shoot, add preview photos.
export default function StaffJob() {
  const { id } = useParams();
  usePageTitle(`Công việc ${id}`);
  const job = useApi(`/api/jobs/${id}`);
  return (
    <div className="stack-lg">
      <p>
        <Link to="/staff">Quay lại công việc của tôi</Link>
      </p>
      <h1>Công việc {id}</h1>
      <DataState request={job} isEmpty={() => false}>
        {(j) => (
          <>
            <div className="panel stack">
              <StatusBadge status={j.status} />
              <dl className="price-list">
                <dt>Loại</dt>
                <dd>{KIND_LABELS[j.kind]}</dd>
                <dt>Booking</dt>
                <dd>{j.bookingId}</dd>
                <dt>Khách</dt>
                <dd>{j.customerName}</dd>
                <dt>Gói</dt>
                <dd>{j.packageName}</dd>
                <dt>Ngày</dt>
                <dd>{formatDate(j.date)}</dd>
                <dt>Giờ</dt>
                <dd>
                  {j.start}-{j.end}
                </dd>
                {j.room ? (
                  <>
                    <dt>Phòng</dt>
                    <dd>{j.room.name}</dd>
                  </>
                ) : null}
                <dt>Số ảnh xem trước</dt>
                <dd>{j.previewCount}</dd>
              </dl>
            </div>
            <Advance job={j} onJob={job.setData} />
            {j.kind === 'shoot' ? (
              <Previews bookingId={j.bookingId} onAdded={(count) => job.setData({ ...j, previewCount: count })} />
            ) : null}
          </>
        )}
      </DataState>
    </div>
  );
}
