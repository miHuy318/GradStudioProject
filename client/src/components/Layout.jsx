import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import AccountMenu from './AccountMenu.jsx';

// Links by role. The role is the one the API returned for the signed-in user.
const NAV = {
  customer: [
    { to: '/chat', label: 'Trò chuyện' },
    { to: '/my-bookings', label: 'Lịch chụp của tôi' },
    { to: '/account', label: 'Nhắc lịch' },
  ],
  admin: [
    { to: '/admin', label: 'Hội thoại', end: true },
    { to: '/admin/bookings', label: 'Booking' },
  ],
  staff: [{ to: '/staff', label: 'Công việc' }],
  superadmin: [
    { to: '/superadmin', label: 'Tài khoản admin', end: true },
    { to: '/superadmin/settings', label: 'Cài đặt' },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = user ? NAV[user.role] || [] : [];

  const signOut = () => {
    logout();
    navigate('/');
  };

  return (
    <>
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand" to="/">
            GradStudio
          </Link>
          <nav className="site-nav" aria-label="Điều hướng chính">
            <ul>
              <li>
                <NavLink to="/" end>
                  Trang chủ
                </NavLink>
              </li>
              {items.map((i) => (
                <li key={i.to}>
                  <NavLink to={i.to} end={i.end}>
                    {i.label}
                  </NavLink>
                </li>
              ))}
              {user ? (
                <li>
                  <AccountMenu user={user} onSignOut={signOut} />
                </li>
              ) : (
                <li>
                  <NavLink to="/login">Đăng nhập</NavLink>
                </li>
              )}
            </ul>
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="site-footer__inner">
          <p>GradStudio – studio ảnh kỷ yếu, tốt nghiệp và chân dung. Đây là bản thử nghiệm: thanh toán chỉ là mô phỏng.</p>
        </div>
      </footer>
    </>
  );
}