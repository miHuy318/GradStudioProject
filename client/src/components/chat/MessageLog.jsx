import { useEffect, useRef } from 'react';
import { formatDateTime } from '../../lib/format.js';

const KIND_LABELS = {
  request: 'Yêu cầu đặt lịch',
  proposal: 'Đề xuất lịch',
  agreement: 'Trả lời đề xuất',
};

// The messages of one conversation, oldest first, in a box that scrolls on its own.
// The box is scrolled to the newest message when it opens and whenever one is added.
// The viewer's own messages sit on the right.
export default function MessageLog({ messages, selfId }) {
  const boxRef = useRef(null);
  const count = messages ? messages.length : 0;

  useEffect(() => {
    const box = boxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [count]);

  if (count === 0) return <p className="note">Chưa có tin nhắn nào.</p>;
  return (
    <div className="chat-box" ref={boxRef} role="log" aria-label="Tin nhắn" tabIndex={0}>
      <ol className="chat-log">
        {messages.map((m) => (
          <li key={m.id} className={m.sender.id === selfId ? 'msg msg--self' : 'msg'}>
            <span className="msg__who">
              {m.sender.name}
              {KIND_LABELS[m.kind] ? ` · ${KIND_LABELS[m.kind]}` : ''}
            </span>
            <span>{m.text}</span>
            <span className="msg__time">{formatDateTime(m.sentAt)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}