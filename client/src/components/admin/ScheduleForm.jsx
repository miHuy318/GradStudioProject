import { useState } from 'react';
import { api } from '../../api/client.js';
import { FormError, SelectField, TextField } from '../Field.jsx';
import { useForm } from '../../hooks/useForm.js';
import { fieldToMessage } from '../../lib/errors.js';
import { addMinutes, buildSlots, slotsToValues, validRange } from '../../lib/slots.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validate(v) {
  const e = {};
  if (!DATE_RE.test(v.date)) e.date = 'Chọn ngày.';
  if (v.withMakeup) {
    if (!v.makeupStaff) e.makeupStaff = 'Chọn người makeup.';
    if (!validRange(v.makeupStart, v.makeupEnd)) e.makeupEnd = 'Nhập giờ makeup, giờ kết thúc phải sau giờ bắt đầu.';
  }
  if (!v.shootStaff) e.shootStaff = 'Chọn người chụp.';
  if (!v.shootRoom) e.shootRoom = 'Chọn phòng chụp.';
  if (!validRange(v.shootStart, v.shootEnd)) e.shootEnd = 'Nhập giờ chụp, giờ kết thúc phải sau giờ bắt đầu.';
  return e;
}

function blank(staff, rooms) {
  return {
    date: '',
    withMakeup: false,
    makeupStaff: (staff.find((s) => s.skill === 'makeup') || {}).id || '',
    makeupStart: '',
    makeupEnd: '',
    shootStaff: (staff.find((s) => s.skill === 'photographer') || {}).id || '',
    shootRoom: rooms.length ? rooms[rooms.length - 1].id : '',
    shootStart: '',
    shootEnd: '',
  };
}

// Start values from what the customer asked for in the chat.
export function valuesFromRequest(request, staff, rooms) {
  const base = blank(staff, rooms);
  if (!request) return base;
  const withMakeup = Boolean(request.extraIds && request.extraIds.includes('ex-makeup'));
  const time = request.preferredTime;
  const shootStart = withMakeup ? addMinutes(time, 60) : time;
  return {
    ...base,
    date: request.preferredDate,
    withMakeup,
    makeupStart: withMakeup ? time : '',
    makeupEnd: withMakeup ? addMinutes(time, 60) : '',
    shootStart,
    shootEnd: addMinutes(shootStart, 120),
  };
}

// Start values from a booking's date and slots.
export function valuesFromBooking(b, staff, rooms) {
  return slotsToValues(b.slots, { ...blank(staff, rooms), date: b.date });
}

// The date, the make-up and the shoot of a booking or a proposal, with "Kiểm tra lịch"
// (the clash check) and one button that sends it (submitLabel).
//   onSubmit(date, slots) does the sending; throw an ApiError to show its message.
export default function ScheduleForm({
  initial,
  staff,
  rooms,
  submitLabel,
  locked,
  lockedNote,
  ignoreBookingId,
  intro,
  onSubmit,
}) {
  const [result, setResult] = useState(null);
  const makeupStaff = staff.filter((s) => s.skill === 'makeup');
  const photographers = staff.filter((s) => s.skill === 'photographer');

  const form = useForm({
    initial,
    validate,
    onSubmit: async (v) => {
      try {
        await onSubmit(v.date, buildSlots(v));
        setResult(null);
      } catch (e) {
        throw fieldToMessage(e, 'slots');
      }
    },
  });

  const check = form.handleAction(async (v) => {
    const body = { date: v.date, slots: buildSlots(v) };
    if (ignoreBookingId) body.ignoreBookingId = ignoreBookingId;
    try {
      setResult(await api('/api/schedule/check', { method: 'POST', body }));
    } catch (e) {
      throw fieldToMessage(e, 'slots');
    }
  });

  const useAlternative = () => {
    form.setValues(slotsToValues(result.alternative.slots, { ...form.values, date: result.alternative.date }));
    setResult(null);
  };

  const staffOptions = (list) => list.map((s) => ({ value: s.id, label: s.name }));

  return (
    <form ref={form.formRef} className="stack" onSubmit={form.handleSubmit} noValidate>
      {intro}
      <TextField label="Ngày chụp" type="date" error={form.errors.date} {...form.bind('date')} />

      <label className="check">
        <input
          type="checkbox"
          checked={form.values.withMakeup}
          onChange={(e) => form.setValue('withMakeup', e.target.checked)}
        />
        <span>Có makeup trước giờ chụp</span>
      </label>

      {form.values.withMakeup ? (
        <fieldset className="stack">
          <legend>Makeup</legend>
          <SelectField
            label="Người makeup"
            placeholder="Chọn người makeup"
            options={staffOptions(makeupStaff)}
            error={form.errors.makeupStaff}
            {...form.bind('makeupStaff')}
          />
          <div className="form-grid">
            <TextField label="Makeup từ" type="time" {...form.bind('makeupStart')} />
            <TextField label="Makeup đến" type="time" error={form.errors.makeupEnd} {...form.bind('makeupEnd')} />
          </div>
        </fieldset>
      ) : null}

      <fieldset className="stack">
        <legend>Buổi chụp</legend>
        <SelectField
          label="Người chụp"
          placeholder="Chọn người chụp"
          options={staffOptions(photographers)}
          error={form.errors.shootStaff}
          {...form.bind('shootStaff')}
        />
        <SelectField
          label="Phòng chụp"
          placeholder="Chọn phòng"
          options={rooms.map((r) => ({ value: r.id, label: r.name }))}
          error={form.errors.shootRoom}
          {...form.bind('shootRoom')}
        />
        <div className="form-grid">
          <TextField label="Chụp từ" type="time" {...form.bind('shootStart')} />
          <TextField label="Chụp đến" type="time" error={form.errors.shootEnd} {...form.bind('shootEnd')} />
        </div>
      </fieldset>

      {result ? (
        <div role="status" className={result.clash ? 'alert stack' : 'panel panel--primary stack'}>
          <p>
            <strong>{result.message}</strong>
          </p>
          {result.reasons.length > 0 ? (
            <ul className="plain-list">
              {result.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ) : null}
          {result.alternative ? (
            <p>
              <button type="button" className="btn btn--secondary" onClick={useAlternative}>
                Dùng thời gian gợi ý
              </button>
            </p>
          ) : null}
        </div>
      ) : null}

      <FormError message={form.formError} />
      {locked && lockedNote ? <p className="note">{lockedNote}</p> : null}
      <div className="row">
        <button type="button" className="btn btn--secondary" disabled={form.submitting || locked} onClick={check}>
          Kiểm tra lịch
        </button>
        <button type="submit" className="btn" disabled={form.submitting || locked}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
