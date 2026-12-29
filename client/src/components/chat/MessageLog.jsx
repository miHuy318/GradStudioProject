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
  const atBottom = useRef(true);
  const count = messages ? messages.length : 0;
  const last = count ? messages[count - 1] : null;

  // Scroll to the newest message when the box opens, when the reader is already at the
  // bottom, or when the newest message is the reader's own. Someone reading older
  // messages is not pulled away by a message that arrives from the other side.
  // The exhaustive-deps rule is switched off on the line below on purpose: the effect must run when the
  // message count changes, not when `last` (a new object on every render) or `selfId` change.
  useEffect(() => {
    const box = boxRef.current;
    if (box && (atBottom.current || (last && last.sender.id === selfId))) box.scrollTop = box.scrollHeight;
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = (e) => {
    const b = e.currentTarget;
    atBottom.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80;
  };

  if (count === 0) return <p className="note">Chưa có tin nhắn nào.</p>;
  return (
    <div className="chat-box" ref={boxRef} role="log" aria-label="Tin nhắn" tabIndex={0} onScroll={onScroll}>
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
