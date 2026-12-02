import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';

// Starts a test payment for a booking and goes to its payment page (/pay/<id>).
//   const pay = useStartPayment('GS-1024');   pay.start('deposit' | 'remaining')
export function useStartPayment(bookingId) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  const start = async (kind) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const p = await api(`/api/bookings/${bookingId}/payments`, { method: 'POST', body: { kind } });
      navigate(p.redirectUrl);
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return { start, busy, error };
}