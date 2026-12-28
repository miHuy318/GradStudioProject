import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function NotFound() {
  usePageTitle('Không tìm thấy trang');
  return (
    <section className="stack">
      <h1>Không tìm thấy trang</h1>
      <p>Địa chỉ này không có trang nào. Hãy quay về trang chủ.</p>
      <p>
        <Link className="btn btn--secondary" to="/">
          Về trang chủ
        </Link>
      </p>
    </section>
  );
}
