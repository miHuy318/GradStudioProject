import { api } from '../../api/client.js';
import ScheduleForm, { valuesFromRequest } from './ScheduleForm.jsx';
import { formatDate } from '../../lib/format.js';

const PROPOSAL_LABELS = {
  open: 'Đang chờ khách trả lời',
  agreed: 'Khách đã đồng ý',
  declined: 'Khách đã từ chối',
  replaced: 'Đã được thay bằng đề xuất mới',
};

// G5: check the schedule for the time the customer wants and propose a time in the chat.
export default function SchedulePanel({ c, request, resources, onConversation }) {
  const proposalMessage = [...c.messages].reverse().find((m) => m.kind === 'proposal');
  const locked = c.status === 'Hoàn thành' || Boolean(c.bookingId);

  const propose = async (date, slots) => {
    const r = await api(`/api/conversations/${c.id}/proposals`, { method: 'POST', body: { date, slots } });
    onConversation({ ...c, status: 'Đang tư vấn', proposal: r.proposal, messages: [...c.messages, r.message] });
  };

  return (
    <section className="stack" aria-labelledby="schedule-title">
      <h2 id="schedule-title">Kiểm tra lịch và đề xuất giờ</h2>
      {c.proposal ? (
        <p className="note">
          Đề xuất gần nhất: {PROPOSAL_LABELS[c.proposal.status]}
          {proposalMessage ? `. ${proposalMessage.text}` : '.'}
        </p>
      ) : (
        <p className="note">Chưa có đề xuất nào.</p>
      )}
      {resources.staff.length === 0 || resources.rooms.length === 0 ? (
        <p className="note">Chưa có nhân viên hoặc phòng để xếp lịch.</p>
      ) : (
        <ScheduleForm
          initial={valuesFromRequest(request, resources.staff, resources.rooms)}
          staff={resources.staff}
          rooms={resources.rooms}
          submitLabel="Gửi đề xuất"
          locked={locked}
          lockedNote={c.bookingId ? 'Đã có booking nên không đề xuất lịch mới.' : 'Cuộc trò chuyện đã hoàn thành.'}
          intro={
            request ? (
              <p className="note">
                Khách muốn: {request.shootType}, {formatDate(request.preferredDate)} lúc {request.preferredTime}.
              </p>
            ) : null
          }
          onSubmit={propose}
        />
      )}
    </section>
  );
}
