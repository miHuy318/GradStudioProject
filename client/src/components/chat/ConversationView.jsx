import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import DataState from '../DataState.jsx';
import StatusBadge from '../StatusBadge.jsx';
import MessageForm from './MessageForm.jsx';
import MessageLog from './MessageLog.jsx';
import RequestForm from './RequestForm.jsx';
import { useApi } from '../../hooks/useApi.js';
import { usePolling } from '../../hooks/usePolling.js';

// The customer's side of one conversation (steps G3 and G6): read the messages, write,
// send a booking request, and answer the studio's proposed time.
function Body({ conv, c, user, services, extras }) {
  const [answering, setAnswering] = useState(false);
  const [answerError, setAnswerError] = useState('');
  const busy = useRef(false);

  const send = async (payload) => {
    const r = await api(`/api/conversations/${c.id}/messages`, { method: 'POST', body: payload });
    conv.setData({ ...c, status: r.status, messages: [...c.messages, r.message] });
  };

  const answer = async (decision) => {
    if (busy.current) return;
    busy.current = true;
    setAnswering(true);
    setAnswerError('');
    try {
      const r = await api(`/api/conversations/${c.id}/agreement`, { method: 'POST', body: { decision } });
      conv.setData({ ...c, status: r.status, proposal: r.proposal, messages: [...c.messages, r.message] });
    } catch (e) {
      setAnswerError(e.message);
    } finally {
      busy.current = false;
      setAnswering(false);
    }
  };

  const open = c.proposal && c.proposal.status === 'open';
  const proposalMessage = [...c.messages].reverse().find((m) => m.kind === 'proposal');
  const done = c.status === 'Hoàn thành';

  return (
    <div className="split">
      <section className="stack chat-pane" aria-labelledby="log-title">
        <div className="row">
          <h2 id="log-title">Tin nhắn</h2>
          <StatusBadge status={c.status} />
        </div>
        <MessageLog messages={c.messages} selfId={user.id} />

        {open ? (
          <div className="panel panel--primary stack" role="group" aria-labelledby="proposal-title">
            <h3 id="proposal-title">Studio đề xuất một khung giờ</h3>
            <p>{proposalMessage ? proposalMessage.text : 'Studio đã đề xuất lịch mới.'}</p>
            <p className="note">Đồng ý chưa giữ lịch: studio chỉ giữ lịch sau khi bạn đặt cọc 30% thành công.</p>
            {answerError ? (
              <p role="alert" className="alert">
                {answerError}
              </p>
            ) : null}
            <div className="row">
              <button type="button" className="btn" disabled={answering} onClick={() => answer('agreed')}>
                Đồng ý với lịch này
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                disabled={answering}
                onClick={() => answer('declined')}
              >
                Từ chối lịch này
              </button>
            </div>
          </div>
        ) : null}

        {c.status === 'Đã chốt lịch' ? (
          <div className="panel stack">
            <p>
              Bạn đã đồng ý lịch. Studio sẽ tạo booking cho bạn; lịch chỉ được giữ sau khi bạn đặt cọc 30% thành công.
            </p>
            {c.bookingId ? (
              <p>
                <Link className="btn btn--secondary" to={`/my-bookings/${c.bookingId}`}>
                  Xem booking {c.bookingId}
                </Link>
              </p>
            ) : (
              <p className="note">Studio chưa tạo booking. Booking sẽ hiện trong “Lịch chụp của tôi” khi có.</p>
            )}
          </div>
        ) : null}

        {done ? (
          <p className="note">Cuộc trò chuyện này đã hoàn thành, nên không nhắn thêm được.</p>
        ) : (
          <MessageForm onSend={send} />
        )}
      </section>

      {done ? null : (
        <section className="stack" aria-labelledby="request-title">
          <h2 id="request-title">Yêu cầu đặt lịch</h2>
          <p className="note">
            Chọn loại chụp, ngày giờ mong muốn và dịch vụ thêm. Studio sẽ kiểm tra lịch rồi đề xuất khung giờ.
          </p>
          <RequestForm onSend={send} services={services} extras={extras} />
        </section>
      )}
    </div>
  );
}

export default function ConversationView({ id, user, services, extras }) {
  const conv = useApi(`/api/conversations/${id}`);
  // New messages from the studio appear without pressing anything.
  usePolling(conv.refresh, 5000, conv.status === 'ready');
  return (
    <DataState request={conv} isEmpty={() => false}>
      {(c) => <Body conv={conv} c={c} user={user} services={services} extras={extras} />}
    </DataState>
  );
}
