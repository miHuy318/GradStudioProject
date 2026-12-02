import StatusBadge from './StatusBadge.jsx';
import { formatDate, formatVnd } from '../lib/format.js';

const HOLD_TEXT = {
  'Chờ cọc 30%': 'Lịch chưa được giữ. Studio chỉ giữ lịch sau khi bạn đặt cọc 30% thành công.',
  'Đã đặt lịch': 'Lịch đã được giữ cho bạn.',
  'Hoàn thành': 'Booking đã hoàn thành.',
  'Đã hủy': 'Booking đã bị hủy.',
};

// What a customer sees about one booking: package, times, price, deposit and remainder.
export default function BookingSummary({ b }) {
  return (
    <div className="panel stack">
      <div className="row">
        <StatusBadge status={b.status} />
        <StatusBadge status={b.paymentStatus} />
      </div>
      <p>{HOLD_TEXT[b.status]}</p>
      <dl className="price-list">
        <dt>Gói</dt>
        <dd>{b.package.name}</dd>
        <dt>Loại chụp</dt>
        <dd>{b.shootType}</dd>
        <dt>Ngày chụp</dt>
        <dd>{formatDate(b.date)}</dd>
        <dt>Giờ</dt>
        <dd>
          {b.slots.map((s, i) => (
            <span key={i} className="block">
              {s.kind === 'makeup' ? 'Makeup' : 'Chụp'} {s.start}-{s.end}
            </span>
          ))}
        </dd>
        <dt>Tổng giá</dt>
        <dd>{formatVnd(b.price)}</dd>
        <dt>Cọc {b.deposit.percent}%</dt>
        <dd>
          {formatVnd(b.deposit.amount)} ({b.deposit.status})
        </dd>
        <dt>Còn lại {b.remaining.percent}%</dt>
        <dd>
          {formatVnd(b.remaining.amount)} ({b.remaining.status})
        </dd>
      </dl>
    </div>
  );
}