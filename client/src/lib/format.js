// Small formatting helpers shared by the screens.

export const formatVnd = (n) => new Intl.NumberFormat('vi-VN').format(n) + 'đ';

// 350000, 'person' -> '350.000đ/người'; 1800000, 'package' -> '1.800.000đ'
export const formatPrice = (n, unit) => formatVnd(n) + (unit === 'person' ? '/người' : '');

// '2026-10-24' -> '24/10/2026'
export const formatDate = (d) => (d ? d.split('-').reverse().join('/') : '');

// '2026-10-20T17:21:00+07:00' -> '17:21 20/10/2026' (the text is already in studio time)
export const formatDateTime = (iso) => (iso ? `${iso.slice(11, 16)} ${formatDate(iso.slice(0, 10))}` : '');

export const ROLE_LABELS = {
  customer: 'Khách hàng',
  admin: 'Quản lý studio',
  staff: 'Nhân viên',
  superadmin: 'Superadmin',
};

// Where each role lands after signing in.
export const HOME_BY_ROLE = {
  customer: '/my-bookings',
  admin: '/admin',
  staff: '/staff',
  superadmin: '/superadmin',
};

export const initials = (name) =>
  (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0].toUpperCase())
    .join('');
