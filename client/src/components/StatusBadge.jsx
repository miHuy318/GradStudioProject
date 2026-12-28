// A status always shows as words (never colour alone). Done or confirmed ones get the accent look.
const ACCENT = ['Đã chốt lịch', 'Đã đặt lịch', 'Hoàn thành', 'Đã thanh toán đủ', 'Đã thanh toán', 'Đã cọc 30%'];

export default function StatusBadge({ status }) {
  return <span className={ACCENT.includes(status) ? 'badge badge--accent' : 'badge'}>{status}</span>;
}
