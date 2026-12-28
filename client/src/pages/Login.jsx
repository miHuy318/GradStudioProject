import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { FormError, TextField } from '../components/Field.jsx';
import { useForm } from '../hooks/useForm.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { HOME_BY_ROLE } from '../lib/format.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Limits from docs/api/01-auth.md: e-mail format up to 254 characters, password 1 to 100.
function validate(v) {
  const errors = {};
  const email = v.email.trim();
  if (!email) errors.email = 'Nhập e-mail.';
  else if (!EMAIL_RE.test(email) || email.length > 254) errors.email = 'E-mail chưa đúng định dạng.';
  if (!v.password) errors.password = 'Nhập mật khẩu.';
  else if (v.password.length > 100) errors.password = 'Mật khẩu tối đa 100 ký tự.';
  return errors;
}

const INITIAL = { email: '', password: '' };

export default function Login() {
  usePageTitle('Đăng nhập');
  const { user, login, expired } = useAuth();
  const location = useLocation();
  const from = location.state && location.state.from;

  const form = useForm({
    initial: INITIAL,
    validate,
    onSubmit: (v) => login(v.email.trim(), v.password),
  });

  // Signed in (just now, or already): go back to the page that was asked for,
  // otherwise to the home of the role.
  if (user) return <Navigate to={from || HOME_BY_ROLE[user.role] || '/'} replace />;

  return (
    <section className="stack">
      <h1>Đăng nhập</h1>
      {expired ? (
        <p role="status" className="alert form-narrow">
          Phiên đăng nhập đã hết hạn hoặc không còn hợp lệ. Hãy đăng nhập lại.
        </p>
      ) : null}
      <form ref={form.formRef} className="panel stack form-narrow" onSubmit={form.handleSubmit} noValidate>
        <TextField
          label="E-mail"
          type="email"
          autoComplete="username"
          error={form.errors.email}
          {...form.bind('email')}
        />
        <TextField
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          error={form.errors.password}
          {...form.bind('password')}
        />
        <FormError message={form.formError} />
        <p>
          <button type="submit" className="btn" disabled={form.submitting}>
            Đăng nhập
          </button>
        </p>
      </form>
    </section>
  );
}
