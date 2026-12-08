import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROLE_LABELS, initials } from '../lib/format.js';

// Signed out: a "Đăng nhập" button that goes to /login.
// Signed in: the user's box in the header. Pressing it opens a small panel below it
// with the account options (for now only "Đăng xuất"). It closes on Escape (focus
// goes back to the box), on a press outside, and when focus leaves it.
export default function AccountMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPress = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onPress);
    document.addEventListener('touchstart', onPress);
    return () => {
      document.removeEventListener('mousedown', onPress);
      document.removeEventListener('touchstart', onPress);
    };
  }, [open]);

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && open) {
      setOpen(false);
      if (toggleRef.current) toggleRef.current.focus();
    }
  };

  const onBlur = (e) => {
    if (open && wrapRef.current && !wrapRef.current.contains(e.relatedTarget)) setOpen(false);
  };

  const signOut = () => {
    setOpen(false);
    onSignOut();
  };

  if (!user) {
    return (
      <Link className="btn" to="/login">
        Đăng nhập
      </Link>
    );
  }

  return (
    <div className="account-menu" ref={wrapRef} onKeyDown={onKeyDown} onBlur={onBlur}>
      <button
        type="button"
        ref={toggleRef}
        className="account-menu__toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="avatar avatar--small" aria-hidden="true">
          {initials(user.name)}
        </span>
        <span className="nav-account__text">
          <span className="nav-account__name">{user.name}</span>
          <span className="nav-account__role">{ROLE_LABELS[user.role]}</span>
        </span>
        <span className="account-menu__caret" aria-hidden="true">
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open ? (
        <div id={panelId} className="account-menu__panel">
          <button type="button" className="account-menu__item" onClick={signOut}>
            Đăng xuất
          </button>
        </div>
      ) : null}
    </div>
  );
}