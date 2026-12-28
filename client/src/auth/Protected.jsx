import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import { HOME_BY_ROLE } from '../lib/format.js';
import { usePageTitle } from '../hooks/usePageTitle.js';

function Forbidden({ role }) {
  usePageTitle('Không có quyền');
  return (
    <section className="stack">
      <h1>Bạn không có quyền xem trang này</h1>
      <p>Trang này dành cho vai trò khác. Muốn dùng trang này, hãy đăng xuất rồi đăng nhập bằng tài khoản phù hợp.</p>
      <p>
        <Link className="btn btn--secondary" to={HOME_BY_ROLE[role] || '/'}>
          Về trang của bạn
        </Link>
      </p>
    </section>
  );
}

// Wraps a screen: signed out goes to /login (and comes back after signing in);
// another role sees "no permission" at the same address.
export default function Protected({ roles, children }) {
  const { user, status, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <section className="stack">
        <h1>Đang khôi phục phiên đăng nhập</h1>
        <p role="status" className="note">
          Đang tải…
        </p>
      </section>
    );
  }
  if (status === 'error') {
    return (
      <section className="stack">
        <h1>Chưa khôi phục được phiên đăng nhập</h1>
        <div role="alert" className="alert stack">
          <p>Hãy thử lại.</p>
          <p>
            <button type="button" className="btn" onClick={retry}>
              Thử lại
            </button>
          </p>
        </div>
      </section>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (!roles.includes(user.role)) return <Forbidden role={user.role} />;
  return children;
}
