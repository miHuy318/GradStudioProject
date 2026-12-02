import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import DataState from '../components/DataState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import BookingPanel from '../components/admin/BookingPanel.jsx';
import SchedulePanel from '../components/admin/SchedulePanel.jsx';
import MessageForm from '../components/chat/MessageForm.jsx';
import MessageLog from '../components/chat/MessageLog.jsx';
import { useApi } from '../hooks/useApi.js';
import { usePageTitle } from '../hooks/usePageTitle.js';

function Body({ conv, c, user }) {
  const done = c.status === 'Hoàn thành';
  const lastRequest = [...c.messages].reverse().find((m) => m.kind === 'request');
  const request = lastRequest ? lastRequest.payload : null;

  const reply = async (payload) => {
    const r = await api(`/api/conversations/${c.id}/messages`, { method: 'POST', body: payload });
    conv.setData({ ...c, status: r.status, messages: [...c.messages, r.message] });
  };

  return (
    <div className="split">
      <section className="stack" aria-labelledby="log-title">
        <div className="row">
          <h2 id="log-title">Tin nhắn</h2>
          <StatusBadge status={c.status} />
          <button type="button" className="btn btn--secondary" onClick={conv.reload}>
            Cập nhật
          </button>
        </div>
        <MessageLog messages={c.messages} selfId={user.id} />
        {done ? (
          <p className="note">Cuộc trò chuyện đã hoàn thành, không nhắn thêm được.</p>
        ) : (
          <MessageForm onSend={reply} label="Trả lời khách" />
        )}
      </section>
      <div className="stack-lg">
        <SchedulePanel c={c} request={request} onConversation={conv.setData} />
        <BookingPanel c={c} request={request} onConversation={conv.setData} />
      </div>
    </div>
  );
}

// G4, G5, G6: one conversation as the admin sees it.
export default function AdminConversation() {
  const { id } = useParams();
  const { user } = useAuth();
  const conv = useApi(`/api/conversations/${id}`);
  usePageTitle(conv.data ? `Cuộc trò chuyện với ${conv.data.customer.name}` : 'Cuộc trò chuyện');
  return (
    <div className="stack-lg">
      <p>
        <Link to="/admin">Quay lại danh sách hội thoại</Link>
      </p>
      <h1>{conv.data ? `Cuộc trò chuyện với ${conv.data.customer.name}` : 'Cuộc trò chuyện'}</h1>
      <DataState request={conv} isEmpty={() => false}>
        {(c) => <Body conv={conv} c={c} user={user} />}
      </DataState>
    </div>
  );
}