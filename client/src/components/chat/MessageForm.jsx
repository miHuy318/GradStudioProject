import { FormError, TextArea } from '../Field.jsx';
import { useForm } from '../../hooks/useForm.js';

const INITIAL = { message: '' };

// Limits from docs/api/03-chat.md: 1 to 1000 characters.
function validate(v) {
  const text = v.message.trim();
  if (!text) return { message: 'Nhập tin nhắn.' };
  if (text.length > 1000) return { message: 'Tin nhắn tối đa 1000 ký tự.' };
  return {};
}

// onSend({ message }) sends it; the screen that owns the conversation updates from the answer.
export default function MessageForm({ onSend, label = 'Tin nhắn cho studio' }) {
  const form = useForm({
    initial: INITIAL,
    validate,
    onSubmit: async (v) => {
      await onSend({ message: v.message.trim() });
      form.reset();
    },
  });

  // Enter sends, Shift+Enter starts a new line. While a Vietnamese input method is
  // still composing a letter, Enter belongs to it and must not send.
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      form.handleSubmit();
    }
  };

  return (
    <form ref={form.formRef} className="stack" onSubmit={form.handleSubmit} noValidate>
      <TextArea
        label={label}
        rows={3}
        hint="Nhấn Enter để gửi, Shift + Enter để xuống dòng."
        error={form.errors.message}
        onKeyDown={onKeyDown}
        {...form.bind('message')}
      />
      <FormError message={form.formError} />
      <p>
        <button type="submit" className="btn" disabled={form.submitting}>
          Gửi tin nhắn
        </button>
      </p>
    </form>
  );
}