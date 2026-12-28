import { useLayoutEffect, useRef } from 'react';
import { FormError, TextArea } from '../Field.jsx';
import { useForm } from '../../hooks/useForm.js';

const INITIAL = { message: '' };
const MAX_LINES = 3;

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

  // One line to start with. It grows by itself as lines are added (Shift+Enter) up to
  // MAX_LINES lines, then it scrolls. The user cannot drag it to another size.
  const box = useRef(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const css = getComputedStyle(el);
    const line = parseFloat(css.lineHeight);
    const frame =
      parseFloat(css.paddingTop) +
      parseFloat(css.paddingBottom) +
      parseFloat(css.borderTopWidth) +
      parseFloat(css.borderBottomWidth);
    const most = line * MAX_LINES + frame;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + parseFloat(css.borderTopWidth) + parseFloat(css.borderBottomWidth), most)}px`;
    el.style.overflowY = el.scrollHeight + 2 > most ? 'auto' : 'hidden';
  }, [form.values.message]);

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
        rows={1}
        className="textarea--chat"
        inputRef={box}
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
