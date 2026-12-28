import { useState } from 'react';
import DataState from '../components/DataState.jsx';
import { FormError, TextField } from '../components/Field.jsx';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useForm } from '../hooks/useForm.js';
import { usePageTitle } from '../hooks/usePageTitle.js';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function validate(v) {
  const e = {};
  if (!TIME_RE.test(v.open)) e.open = 'Nhập giờ mở cửa.';
  if (!TIME_RE.test(v.close)) e.close = 'Nhập giờ đóng cửa.';
  else if (TIME_RE.test(v.open) && v.close <= v.open) e.close = 'Giờ đóng cửa phải sau giờ mở cửa.';
  const n = Number(v.lead);
  if (v.lead === '' || !Number.isInteger(n) || n < 1 || n > 168) e.lead = 'Nhập số giờ nguyên từ 1 đến 168.';
  return e;
}

function SettingsForm({ settings, onSaved }) {
  const [saved, setSaved] = useState(false);
  const form = useForm({
    initial: {
      open: settings.openingHours.open,
      close: settings.openingHours.close,
      lead: String(settings.reminderLeadHours),
    },
    validate,
    onSubmit: async (v) => {
      setSaved(false);
      try {
        onSaved(
          await api('/api/settings', {
            method: 'PUT',
            body: { openingHours: { open: v.open, close: v.close }, reminderLeadHours: Number(v.lead) },
          }),
        );
      } catch (e) {
        if (e.fields) {
          e.fields = {
            open: e.fields['openingHours.open'],
            close: e.fields['openingHours.close'],
            lead: e.fields.reminderLeadHours,
          };
        }
        throw e;
      }
      setSaved(true);
    },
  });
  return (
    <form ref={form.formRef} className="stack" onSubmit={form.handleSubmit} noValidate>
      <div className="form-grid">
        <TextField label="Giờ mở cửa" type="time" error={form.errors.open} {...form.bind('open')} />
        <TextField label="Giờ đóng cửa" type="time" error={form.errors.close} {...form.bind('close')} />
      </div>
      <TextField
        label="Nhắc lịch trước (giờ)"
        type="number"
        inputMode="numeric"
        hint="Từ 1 đến 168 giờ trước giờ sớm nhất của booking."
        error={form.errors.lead}
        {...form.bind('lead')}
      />
      <FormError message={form.formError} />
      {saved ? <p role="status">Đã lưu cài đặt.</p> : null}
      <p>
        <button type="submit" className="btn" disabled={form.submitting}>
          Lưu cài đặt
        </button>
      </p>
    </form>
  );
}

// G11: opening hours and reminder lead time.
export default function SuperadminSettings() {
  usePageTitle('Cài đặt hệ thống');
  const settings = useApi('/api/settings');
  return (
    <div className="stack-lg">
      <h1>Cài đặt hệ thống</h1>
      <DataState request={settings} isEmpty={() => false}>
        {(s) => <SettingsForm settings={s} onSaved={settings.setData} />}
      </DataState>
    </div>
  );
}
