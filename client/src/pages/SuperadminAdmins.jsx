import DataState from '../components/DataState.jsx';
import { FormError, TextField } from '../components/Field.jsx';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useForm } from '../hooks/useForm.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { formatDateTime } from '../lib/format.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(v) {
  const e = {};
  const name = v.name.trim();
  if (!name) e.name = 'Nhập họ tên.';
  else if (name.length > 100) e.name = 'Họ tên tối đa 100 ký tự.';
  const email = v.email.trim();
  if (!email) e.email = 'Nhập e-mail.';
  else if (!EMAIL_RE.test(email) || email.length > 254) e.email = 'Nhập e-mail đúng dạng, ví dụ ten@gradstudio.test.';
  if (v.password.length < 8 || v.password.length > 100) e.password = 'Nhập mật khẩu từ 8 đến 100 ký tự.';
  return e;
}

// G11: list the admin accounts and create a new one.
export default function SuperadminAdmins() {
  usePageTitle('Tài khoản admin');
  const admins = useApi('/api/admins');
  const form = useForm({
    initial: { name: '', email: '', password: '' },
    validate,
    onSubmit: async (v) => {
      let created;
      try {
        created = await api('/api/admins', {
          method: 'POST',
          body: { name: v.name.trim(), email: v.email.trim(), password: v.password },
        });
      } catch (e) {
        if (e.code === 'already_exists') e.fields = { email: e.message };
        throw e;
      }
      admins.setData([...(admins.data || []), created]);
      form.reset();
    },
  });

  return (
    <div className="stack-lg">
      <h1>Tài khoản admin</h1>
      <section className="stack" aria-labelledby="admin-list-title">
        <h2 id="admin-list-title">Danh sách admin</h2>
        <DataState request={admins} empty="Chưa có tài khoản admin nào.">
          {(items) => (
            <ul className="card-grid">
              {items.map((a) => (
                <li key={a.id} className="card stack">
                  <h3>{a.name}</h3>
                  <p>{a.email}</p>
                  <p className="note">Tạo lúc {formatDateTime(a.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </DataState>
      </section>
      <section className="stack" aria-labelledby="admin-new-title">
        <h2 id="admin-new-title">Tạo tài khoản admin</h2>
        <form ref={form.formRef} className="stack" onSubmit={form.handleSubmit} noValidate>
          <TextField label="Họ tên" autoComplete="off" error={form.errors.name} {...form.bind('name')} />
          <TextField label="E-mail" type="email" autoComplete="off" error={form.errors.email} {...form.bind('email')} />
          <TextField
            label="Mật khẩu"
            type="password"
            autoComplete="new-password"
            hint="Từ 8 ký tự."
            error={form.errors.password}
            {...form.bind('password')}
          />
          <FormError message={form.formError} />
          <p>
            <button type="submit" className="btn" disabled={form.submitting}>
              Tạo tài khoản
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}
