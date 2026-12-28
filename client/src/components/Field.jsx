import { useId } from 'react';

// A labelled form field. The label is always visible. The message sits right under
// the field and is tied to it with aria-describedby, so Tab reaches it with the field.
export function Field({ label, error, hint, children }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? (
        <p id={hintId} className="note">
          {hint}
        </p>
      ) : null}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? 'true' : undefined })}
      {error ? (
        <p id={errorId} className="field__error">
          <strong>Lỗi:</strong> {error}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({ label, error, hint, type = 'text', ...props }) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => <input type={type} {...a11y} {...props} />}
    </Field>
  );
}

export function TextArea({ label, error, hint, rows = 3, inputRef, ...props }) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => <textarea ref={inputRef} rows={rows} {...a11y} {...props} />}
    </Field>
  );
}

// options: [{ value, label }]
export function SelectField({ label, error, hint, options, placeholder, ...props }) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => (
        <select {...a11y} {...props}>
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

// File input. The form checks the type and size (see checkImage) before sending.
export function FileField({ label, error, hint, accept, ...props }) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => <input type="file" accept={accept} {...a11y} {...props} />}
    </Field>
  );
}

// Returns a message, or '' when the file is fine. Limits come from the contract
// (docs/api/09-gallery.md): JPEG or PNG, at most 2 MB.
export function checkImage(file, { types = ['image/jpeg', 'image/png'], maxBytes = 2 * 1024 * 1024 } = {}) {
  if (!file) return 'Chọn một ảnh.';
  if (!types.includes(file.type)) return 'Chỉ nhận ảnh JPEG hoặc PNG.';
  if (file.size > maxBytes) return 'Ảnh tối đa 2 MB.';
  return '';
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="alert">
      {message}
    </p>
  );
}
