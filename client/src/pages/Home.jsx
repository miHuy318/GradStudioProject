import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import PageData from '../components/PageData.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { HOME_BY_ROLE, formatDate, formatPrice, formatVnd } from '../lib/format.js';

// G1: the public home and catalogue. The five parts load together through one PageData:
// one loading message, one error with one Retry. Each part keeps its own empty message.
function Section({ id, title, list, empty, children }) {
  return (
    <section id={id} className="section-box" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {list.length === 0 ? <p className="note">{empty}</p> : children(list)}
    </section>
  );
}

const SECTIONS = [
  { id: 'dich-vu', label: 'Dịch vụ' },
  { id: 'goi-chup', label: 'Gói chụp và giá' },
  { id: 'dich-vu-them', label: 'Dịch vụ thêm' },
  { id: 'anh-mau', label: 'Ảnh mẫu' },
  { id: 'danh-gia', label: 'Đánh giá' },
];

function Cta() {
  const { user } = useAuth();
  if (!user) {
    return (
      <p>
        <Link className="btn" to="/login">
          Đăng nhập để đặt lịch
        </Link>
      </p>
    );
  }
  if (user.role === 'customer') {
    return (
      <p>
        <Link className="btn" to="/chat">
          Trò chuyện với studio
        </Link>
      </p>
    );
  }
  return (
    <p>
      <Link className="btn" to={HOME_BY_ROLE[user.role] || '/'}>
        Về trang của bạn
      </Link>
    </p>
  );
}

export default function Home() {
  usePageTitle('Studio ảnh kỷ yếu và tốt nghiệp');
  const services = useApi('/api/services');
  const packages = useApi('/api/packages');
  const extras = useApi('/api/extras');
  const photos = useApi('/api/photos');
  const reviews = useApi('/api/reviews');

  return (
    <div className="stack-lg">
      <section className="stack">
        <h1>GradStudio: ảnh kỷ yếu, tốt nghiệp và chân dung</h1>
        <p>
          Chọn dịch vụ, nhắn cho studio để hẹn giờ, rồi đặt cọc 30% để giữ lịch chụp. Thanh toán trên trang này chỉ là
          mô phỏng.
        </p>
        <Cta />
      </section>

      <PageData requests={[services, packages, extras, photos, reviews]}>
        {() => (
          <>
            <nav className="page-nav" aria-label="Trong trang này">
              <ul>
                {SECTIONS.map((x) => (
                  <li key={x.id}>
                    <a href={`#${x.id}`}>{x.label}</a>
                  </li>
                ))}
              </ul>
            </nav>

            <Section id="dich-vu" title="Dịch vụ" list={services.data} empty="Studio chưa có dịch vụ nào.">
              {(list) => (
                <ul className="card-grid">
                  {list.map((s) => (
                    <li key={s.id} className="card">
                      <h3>{s.name}</h3>
                      <p>{s.description}</p>
                      <p className="price">Từ {formatPrice(s.fromPrice, s.priceUnit)}</p>
                      <p className="note">Loại chụp: {s.shootTypes.join(', ')}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section id="goi-chup" title="Gói chụp và giá" list={packages.data} empty="Studio chưa có gói chụp nào.">
              {(list) => (
                <ul className="card-grid">
                  {list.map((p) => (
                    <li key={p.id} className="card">
                      <h3>{p.name}</h3>
                      <p>{p.description}</p>
                      <p className="price">{formatPrice(p.price, p.priceUnit)}</p>
                      <p className="note">
                        {p.durationHours} giờ chụp, chọn tối đa {p.maxPhotos} ảnh chỉnh
                      </p>
                      <ul className="plain-list">
                        {p.includes.map((i) => (
                          <li key={i}>{i}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section id="dich-vu-them" title="Dịch vụ thêm" list={extras.data} empty="Hiện chưa có dịch vụ thêm.">
              {(list) => (
                <ul className="card-grid">
                  {list.map((e) => (
                    <li key={e.id} className="card">
                      <h3>{e.name}</h3>
                      <p>{e.description}</p>
                      <p className="price">{formatVnd(e.price)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section id="anh-mau" title="Ảnh mẫu" list={photos.data} empty="Chưa có ảnh mẫu.">
              {(list) => (
                <>
                  <p className="note">Các hình dưới đây là minh họa, không phải ảnh của khách hàng.</p>
                  <ul className="photo-grid">
                    {list.map((p) => (
                      <li key={p.id}>
                        <figure>
                          <img src={p.url} alt={p.title} loading="lazy" />
                          <figcaption>{p.title}</figcaption>
                        </figure>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Section>

            <Section id="danh-gia" title="Đánh giá của khách" list={reviews.data} empty="Chưa có đánh giá nào.">
              {(list) => (
                <ul className="card-grid">
                  {list.map((r) => (
                    <li key={r.id} className="card">
                      <h3>{r.author}</h3>
                      <p className="price">{r.rating}/5 sao</p>
                      <p>{r.text}</p>
                      <p className="note">{formatDate(r.date)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </>
        )}
      </PageData>
    </div>
  );
}
