import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import PageData from '../components/PageData.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConversationView from '../components/chat/ConversationView.jsx';
import MessageForm from '../components/chat/MessageForm.jsx';
import RequestForm from '../components/chat/RequestForm.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePolling } from '../hooks/usePolling.js';
import { usePageTitle } from '../hooks/usePageTitle.js';

// G3 and G6: the customer's chat with the studio, at /chat.
export default function Chat() {
  usePageTitle('Trò chuyện với studio');
  const { user } = useAuth();
  const list = useApi('/api/conversations');
  const services = useApi('/api/services');
  const extras = useApi('/api/extras');
  usePolling(list.refresh, 10000, list.status === 'ready');
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const create = async (payload) => {
    const c = await api('/api/conversations', { method: 'POST', body: payload });
    list.reload();
    navigate(`/chat?id=${c.id}`);
  };

  const compose = (intro) => (
    <div className="stack-lg">
      {intro ? <p className="note">{intro}</p> : null}
      <div className="split">
        <section className="stack" aria-labelledby="first-title">
          <h2 id="first-title">Nhắn cho studio</h2>
          <MessageForm onSend={create} />
        </section>
        <section className="stack" aria-labelledby="first-request-title">
          <h2 id="first-request-title">Yêu cầu đặt lịch</h2>
          <RequestForm onSend={create} services={services.data} extras={extras.data} />
        </section>
      </div>
    </div>
  );

  return (
    <div className="stack-lg">
      <h1>Trò chuyện với studio</h1>
      <PageData requests={[list, services, extras]}>
        {() => {
          const items = list.data;
          if (items.length === 0) {
            return compose('Bạn chưa có cuộc trò chuyện nào. Gửi tin nhắn hoặc yêu cầu đặt lịch để bắt đầu.');
          }
          if (params.get('new') === '1') {
            return (
              <div className="stack-lg">
                <p>
                  <Link to="/chat">Quay lại cuộc trò chuyện</Link>
                </p>
                {compose('')}
              </div>
            );
          }
          const selected = items.find((i) => i.id === params.get('id')) || items[0];
          return (
            <div className="stack-lg">
              <nav aria-label="Các cuộc trò chuyện của bạn" className="stack">
                <ul className="conv-list">
                  {items.map((i) => (
                    <li key={i.id} className={i.id === selected.id ? 'conv conv--active' : 'conv'}>
                      <div className="conv__body">
                        <Link to={`/chat?id=${i.id}`} aria-current={i.id === selected.id ? 'page' : undefined}>
                          {i.shootType || 'Cuộc trò chuyện'} ({i.id})
                        </Link>
                        <StatusBadge status={i.status} />
                        <span className="note">{i.lastMessage.text}</span>
                      </div>
                    </li>
                  ))}
                </ul>
                <p>
                  <Link to="/chat?new=1">Bắt đầu cuộc trò chuyện mới</Link>
                </p>
              </nav>
              <ConversationView
                key={selected.id}
                id={selected.id}
                user={user}
                services={services.data}
                extras={extras.data}
              />
            </div>
          );
        }}
      </PageData>
    </div>
  );
}
