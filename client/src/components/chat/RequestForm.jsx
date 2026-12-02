import DataState from '../DataState.jsx';
import { FormError, SelectField, TextField } from '../Field.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useForm } from '../../hooks/useForm.js';
import { stripPrefix } from '../../lib/errors.js';
import { formatVnd } from '../../lib/format.js';

const INITIAL = { shootType: '', preferredDate: '', preferredTime: '', extraIds: [] };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Limits from docs/api/03-chat.md: a shoot type from the services, a date (YYYY-MM-DD)
// and a time (HH:MM) between 08:00 and 18:00.
function validate(v) {
  const errors = {};
  if (!v.shootType) errors.shootType = 'Chọn loại chụp.';
  if (!DATE_RE.test(v.preferredDate)) errors.preferredDate = 'Chọn ngày chụp.';
  if (!/^\d{2}:\d{2}$/.test(v.preferredTime)) errors.preferredTime = 'Chọn giờ chụp.';
  else if (v.preferredTime < '08:00' || v.preferredTime >= '18:00') errors.preferredTime = 'Chọn giờ từ 08:00 đến trước 18:00.';
  return errors;
}

function Form({ shootTypes, extras, onSend }) {
  const form = useForm({
    initial: INITIAL,
    validate,
    onSubmit: async (v) => {
      try {
        await onSend({
          request: {
            shootType: v.shootType,
            preferredDate: v.preferredDate,
            preferredTime: v.preferredTime,
            extraIds: v.extraIds,
          },
        });
        form.reset();
      } catch (e) {
        throw stripPrefix(e, 'request.');
      }
    },
  });

  const toggleExtra = (id) => {
    const has = form.values.extraIds.includes(id);
    form.setValue('extraIds', has ? form.values.extraIds.filter((x) => x !== id) : [...form.values.extraIds, id]);
  };

  return (
    <form ref={form.formRef} className="stack" onSubmit={form.handleSubmit} noValidate>
      <SelectField
        label="Loại chụp"
        placeholder="Chọn loại chụp"
        options={shootTypes.map((t) => ({ value: t, label: t }))}
        error={form.errors.shootType}
        {...form.bind('shootType')}
      />
      <TextField label="Ngày muốn chụp" type="date" error={form.errors.preferredDate} {...form.bind('preferredDate')} />
      <TextField
        label="Giờ muốn chụp"
        type="time"
        hint="Studio mở cửa từ 08:00 đến 18:00."
        error={form.errors.preferredTime}
        {...form.bind('preferredTime')}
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
      <p>
        <button type="submit" className="btn" disabled={form.submitting}>
          Gửi yêu cầu đặt lịch
        </button>
      </p>
    </form>
  );
}

// onSend({ request }) sends it. Loads the shoot types and the extras itself (two requests,
// each with its own loading and error state).
export default function RequestForm({ onSend }) {
  const services = useApi('/api/services');
  const extras = useApi('/api/extras');
  return (
    <DataState request={services} empty="Studio chưa có loại chụp nào để chọn.">
      {(list) => {
        const shootTypes = list.flatMap((s) => s.shootTypes);
        return (
          <DataState request={extras} isEmpty={() => false}>
            {(ex) => <Form shootTypes={shootTypes} extras={ex} onSend={onSend} />}
          </DataState>
        );
      }}
    </DataState>
  );
}