import { useState } from 'react';
import { api } from '../../api/client.js';
import DataState from '../DataState.jsx';
import { FormError, SelectField, TextField } from '../Field.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useForm } from '../../hooks/useForm.js';
import { fieldToMessage } from '../../lib/errors.js';
import { formatDate } from '../../lib/format.js';
import { addMinutes, buildSlots, slotsToValues, validRange } from '../../lib/slots.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PROPOSAL_LABELS = {
  open: 'Đang chờ khách trả lời',
  agreed: 'Khách đã đồng ý',
  declined: 'Khách đã từ chối',
  replaced: 'Đã được thay bằng đề xuất mới',
};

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

// What the customer asked for (the last booking request in the chat) pre-fills the form.
function initialValues(request, staff, rooms) {
  const makeupStaff = (staff.find((s) => s.skill === 'makeup') || {}).id || '';
  const shootStaff = (staff.find((s) => s.skill === 'photographer') || {}).id || '';
  const room = rooms.length ? rooms[rooms.length - 1].id : '';
  const withMakeup = Boolean(request && request.extraIds && request.extraIds.includes('ex-makeup'));
  const time = request ? request.preferredTime : '';
  const shootStart = withMakeup ? addMinutes(time, 60) : time;
  return {
    date: request ? request.preferredDate : '',
    withMakeup,
    makeupStaff,
    makeupStart: withMakeup ? time : '',
    makeupEnd: withMakeup ? addMinutes(time, 60) : '',
    shootStaff,
    shootRoom: room,
    shootStart,
    shootEnd: addMinutes(shootStart, 120),
  };
}

function Form({ c, request, staff, rooms, onConversation }) {
  const [result, setResult] = useState(null);
  const makeupStaff = staff.filter((s) => s.skill === 'makeup');
  const photographers = staff.filter((s) => s.skill === 'photographer');
  const locked = c.status === 'Hoàn thành' || Boolean(c.bookingId);

  const form = useForm({
    initial: initialValues(request, staff, rooms),
    validate,
    onSubmit: async (v) => {
      try {
        const r = await api(`/api/conversations/${c.id}/proposals`, {
          method: 'POST',
          body: { date: v.date, slots: buildSlots(v) },
        });
        setResult(null);
        onConversation({ ...c, status: 'Đang tư vấn', proposal: r.proposal, messages: [...c.messages, r.message] });
      } catch (e) {
        throw fieldToMessage(e, 'slots');
      }
    },
  });

  const check = form.handleAction(async (v) => {
    try {
      setResult(await api('/api/schedule/check', { method: 'POST', body: { date: v.date, slots: buildSlots(v) } }));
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
      {request ? (
        <p className="note">
          Khách muốn: {request.shootType}, {formatDate(request.preferredDate)} lúc {request.preferredTime}.
        </p>
      ) : null}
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
            <strong>{result.clash ? 'Trùng lịch.' : 'Không trùng lịch.'}</strong> {result.message}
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
      {locked ? (
        <p className="note">
          {c.bookingId ? 'Đã có booking nên không đề xuất lịch mới.' : 'Cuộc trò chuyện đã hoàn thành.'}
        </p>
      ) : null}
      <div className="row">
        <button type="button" className="btn btn--secondary" disabled={form.submitting || locked} onClick={check}>
          Kiểm tra lịch
        </button>
        <button type="submit" className="btn" disabled={form.submitting || locked}>
          Gửi đề xuất
        </button>
      </div>
    </form>
  );
}

// G5: check the schedule for the time the customer wants and propose a time in the chat.
export default function SchedulePanel({ c, request, onConversation }) {
  const resources = useApi('/api/resources');
  const proposalMessage = [...c.messages].reverse().find((m) => m.kind === 'proposal');
  return (
    <section className="stack" aria-labelledby="schedule-title">
      <h2 id="schedule-title">Kiểm tra lịch và đề xuất giờ</h2>
      {c.proposal ? (
        <p className="note">
          Đề xuất gần nhất: {PROPOSAL_LABELS[c.proposal.status]}
          {proposalMessage ? `. ${proposalMessage.text}` : '.'}
        </p>
      ) : (
        <p className="note">Chưa có đề xuất nào.</p>
      )}
      <DataState request={resources} isEmpty={(d) => d.staff.length === 0 || d.rooms.length === 0} empty="Chưa có nhân viên hoặc phòng để xếp lịch.">
        {(d) => <Form c={c} request={request} staff={d.staff} rooms={d.rooms} onConversation={onConversation} />}
      </DataState>
    </section>
  );
}