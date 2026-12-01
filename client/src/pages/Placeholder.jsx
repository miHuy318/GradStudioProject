import { usePageTitle } from '../hooks/usePageTitle.js';

// Stands in for a screen that a later slice builds. Every use of it in App.jsx is
// replaced by the real screen; none is left at hand-in.
export default function Placeholder({ title, step }) {
  usePageTitle(title);
  return (
    <section className="stack">
      <h1>{title}</h1>
      <p className="note">Màn hình này chưa được xây dựng{step ? ` (bước ${step})` : ''}.</p>
    </section>
  );
}