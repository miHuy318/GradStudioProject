import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import DataState from '../DataState.jsx';
import { FormError, SelectField } from '../Field.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useForm } from '../../hooks/useForm.js';
import { formatDate, formatVnd } from '../../lib/format.js';

function validate(v) {
  const e = {};
  if (!v.packageId) e.packageId = 'Chọn gói.';
  if (!v.shootType) e.shootType = 'Chọn loại chụp.';
  return e;
}

function Form({ c, request, services, packages, extras, onConversation }) {
  const agreed = c.status === 'Đã chốt lịch' && c.proposal && c.proposal.status === 'agreed';

  // Pre-select the package of the service the customer asked about.
  const asked = request ? services.find((s) => s.shootTypes.includes(request.shootType)) : null;
  const firstPackage = (asked ? packages.find((p) => p.serviceId === asked.id) : null) || packages[0];

  const form = useForm({
    initial: {
      packageId: firstPackage ? firstPackage.id : '',
      shootType: asked && request ? request.shootType : '',
      extraIds: [],
    },
    validate,
    onSubmit: async (v) => {
      const b = await api('/api/bookings', {
        method: 'POST',
        body: {
          conversationId: c.id,
          packageId: v.packageId,
          shootType: v.shootType,
          date: c.proposal.date,
          slots: c.proposal.slots,
          extraIds: v.extraIds,
        },
      });
      onConversation({ ...c, bookingId: b.id });
    },
  });

  const pkg = packages.find((p) => p.id === form.values.packageId);
  const service = pkg ? services.find((s) => s.id === pkg.serviceId) : null;
  const shootTypes = service ? service.shootTypes : [];

  const toggleExtra = (id) => {
    const has = form.values.extraIds.includes(id);
    form.setValue('extraIds', has ? form.values.extraIds.filter((x) => x !== id) : [...form.values.extraIds, id]);
  };

  // Changing the package may leave the chosen shoot type outside its service.
  const onPackage = (e) => {
    const next = packages.find((p) => p.id === e.target.value);
    const svc = next ? services.find((s) => s.id === next.serviceId) : null;
    const keep = svc && svc.shootTypes.includes(form.values.shootType) ? form.values.shootType : svc ? svc.shootTypes[0] : '';
    form.setValues({ ...form.values, packageId: e.target.value, shootType: keep });
  };

  return (
    <form ref={form.formRef} className="stack" onSubmit={form.handleSubmit} noValidate>
      {agreed ? (
        <p>
          Lịch khách đã đồng ý: {formatDate(c.proposal.date)}, {c.proposal.slots.map((s) => `${s.start}-${s.end}`).join(', ')}.
        </p>
      ) : null}
      <SelectField
        label="Gói chụp"
        placeholder="Chọn gói"
        options={packages.map((p) => ({ value: p.id, label: `${p.name} (${formatVnd(p.price)})` }))}
        error={form.errors.packageId}
        name="packageId"
        value={form.values.packageId}
        onChange={onPackage}
      />
      <SelectField
        label="Loại chụp"
        placeholder="Chọn loại chụp"
        options={shootTypes.map((t) => ({ value: t, label: t }))}
        error={form.errors.shootType}
        {...form.bind('shootType')}
      />
      {extras.length > 0 ? (
        <fieldset className="stack">
          <legend>Dịch vụ thêm</legend>
          {extras.map((e) => (
            <label key={e.id} className="check">
              <input type="checkbox" checked={form.values.extraIds.includes(e.id)} onChange={() => toggleExtra(e.id)} />
              <span>
                {e.name} ({formatVnd(e.price)})
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <FormError message={form.formError} />
      {agreed ? null : (
        <p id="booking-reason" className="alert">
          Chưa thể tạo booking: khách hàng chưa đồng ý lịch đề xuất.
        </p>
      )}
      <p>
        <button type="submit" className="btn" disabled={!agreed || form.submitting} aria-describedby={agreed ? undefined : 'booking-reason'}>
          Tạo booking
        </button>
      </p>
    </form>
  );
}

// G6: after the customer agrees, the admin creates the booking.
export default function BookingPanel({ c, request, onConversation }) {
  const services = useApi('/api/services');
  const packages = useApi('/api/packages');
  const extras = useApi('/api/extras');

  return (
    <section className="stack" aria-labelledby="booking-title">
      <h2 id="booking-title">Booking cho khách</h2>
      {c.bookingId ? (
        <div className="panel stack">
          <p>
            Đã tạo booking <strong>{c.bookingId}</strong>. Booking chờ khách đặt cọc 30%; lịch chỉ được giữ sau khi cọc thành công.
          </p>
          <p>
            <Link className="btn btn--secondary" to={`/admin/bookings/${c.bookingId}`}>
              Xem booking {c.bookingId}
            </Link>
          </p>
        </div>
      ) : (
        <DataState request={services} empty="Studio chưa có dịch vụ nào.">
          {(sv) => (
            <DataState request={packages} empty="Studio chưa có gói chụp nào.">
              {(pk) => (
                <DataState request={extras} isEmpty={() => false}>
                  {(ex) => <Form c={c} request={request} services={sv} packages={pk} extras={ex} onConversation={onConversation} />}
                </DataState>
              )}
            </DataState>
          )}
        </DataState>
      )}
    </section>
  );
}