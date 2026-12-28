import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client.js';

// Our own small form helper.
//   const form = useForm({ initial, validate, onSubmit });
//   <form ref={form.formRef} onSubmit={form.handleSubmit} noValidate> ... </form>
//
// validate(values) returns { fieldName: 'message' } (empty object = fine). It runs
// when the user presses submit; after that first try it runs again on every change,
// so a message goes away as soon as the field is right. A 400 from the API puts its
// messages on the matching fields. What the user typed stays after an error.
// While a request is out, `submitting` is true and a second submit is ignored.
export function useForm({ initial, validate, onSubmit }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [focusTick, setFocusTick] = useState(0);
  const formRef = useRef(null);
  const busy = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // After a failed try, put the cursor on the first wrong field.
  useEffect(() => {
    if (!focusTick || !formRef.current) return;
    const first = formRef.current.querySelector('[aria-invalid="true"]');
    if (first) first.focus();
  }, [focusTick]);

  const compact = (found) => Object.fromEntries(Object.entries(found || {}).filter(([, m]) => m));

  const setValue = useCallback(
    (name, value) => {
      const next = { ...values, [name]: value };
      setValues(next);
      if (submitted) {
        const found = validate ? validate(next) : {};
        setErrors((prev) => ({ ...prev, [name]: found[name] }));
      }
    },
    [values, submitted, validate],
  );

  const bind = (name) => ({
    name,
    value: values[name] ?? '',
    onChange: (e) => setValue(name, e.target.value),
  });

  // Runs `action(values)` after validating, with the same rules for every button of the form:
  // one request at a time, 400 messages on their fields, other errors in the form's message.
  const run = async (action) => {
    if (busy.current) return;
    setSubmitted(true);
    setFormError('');
    const found = compact(validate ? validate(values) : {});
    if (Object.keys(found).length) {
      setErrors(found);
      setFocusTick((t) => t + 1);
      return;
    }
    setErrors({});
    busy.current = true;
    setSubmitting(true);
    try {
      await action(values);
    } catch (err) {
      if (alive.current) {
        if (err instanceof ApiError && err.fields) {
          setErrors(err.fields);
          setFocusTick((t) => t + 1);
        } else {
          setFormError(err.message || 'Có lỗi xảy ra. Hãy thử lại.');
        }
      }
    } finally {
      busy.current = false;
      if (alive.current) setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    return run(onSubmit);
  };

  // For a second button on the same form (for example "Kiểm tra lịch" next to "Gửi đề xuất").
  const handleAction = (action) => (e) => {
    if (e && e.preventDefault) e.preventDefault();
    return run(action);
  };

  const reset = useCallback(() => {
    setValues(initial);
    setErrors({});
    setSubmitted(false);
    setFormError('');
  }, [initial]);

  return {
    values,
    errors,
    formError,
    submitting,
    setValue,
    bind,
    handleSubmit,
    handleAction,
    formRef,
    reset,
    setValues,
  };
}
