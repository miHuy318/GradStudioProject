import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import PageData from '../components/PageData.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import BookingPanel from '../components/admin/BookingPanel.jsx';
import SchedulePanel from '../components/admin/SchedulePanel.jsx';
import MessageForm from '../components/chat/MessageForm.jsx';
import MessageLog from '../components/chat/MessageLog.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePolling } from '../hooks/usePolling.js';
import { usePageTitle } from '../hooks/usePageTitle.js';

function Body({ conv, c, user, catalogue }) {
  const done = c.status === 'Hoàn thành';
  const lastRequest = [...c.messages].reverse().find((m) => m.kind === 'request');
  const request = lastRequest ? lastRequest.payload : null;

  const reply = async (payload) => {
    const r = await api(`/api/conversations/${c.id}/messages`, { method: 'POST', body: payload });
    conv.setData({ ...c, status: r.status, messages: [...c.messages, r.message] });
  };

  return (
    <div className="split">
      <section className="stack chat-pane" aria-labelledby="log-title">
        <div className="row">
          <h2 id="log-title">Tin nhắn</h2>
          <StatusBadge status={c.status} />
        </div>
        <MessageLog messages={c.messages} selfId={user.id} />
        {done ? (
          <p className="note">Cuộc trò chuyện đã hoàn thành, không nhắn thêm được.</p>
        ) : (
          <MessageForm onSend={reply} label="Trả lời khách" />
        )}
      </section>
      <div className="stack-lg">
        <SchedulePanel c={c} request={request} resources={catalogue.resources} onConversation={conv.setData} />
        <BookingPanel c={c} request={request} catalogue={catalogue} onConversation={conv.setData} />
      </div>
    </div>
  );
}

// G4, G5, G6: one conversation as the admin sees it.
export default function AdminConversation() {
  const { id } = useParams();
  const { user } = useAuth();
  const conv = useApi(`/api/conversations/${id}`);
  const resources = useApi('/api/resources');
  const services = useApi('/api/services');
  const packages = useApi('/api/packages');
  const extras = useApi('/api/extras');
  // New messages from the customer appear without pressing anything.
  usePolling(conv.refresh, 5000, conv.status === 'ready');
  usePageTitle(conv.data ? `Cuộc trò chuyện với ${conv.data.customer.name}` : 'Cuộc trò chuyện');
  return (
    <div className="stack-lg">
      <p>
        <Link to="/admin">Quay lại danh sách hội thoại</Link>
      </p>
      <h1>{conv.data ? `Cuộc trò chuyện với ${conv.data.customer.name}` : 'Cuộc trò chuyện'}</h1>
      <PageData requests={[conv, resources, services, packages, extras]}>
        {() => (
          <Body
            conv={conv}
            c={conv.data}
            user={user}
            catalogue={{
              resources: resources.data,
              services: services.data,
              packages: packages.data,
              extras: extras.data,
            }}
          />
        )}
      </PageData>
    </div>
  );
}
