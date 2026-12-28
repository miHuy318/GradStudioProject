import { useRef, useState } from 'react';
import { api } from '../api/client.js';

// Starts a payment for a booking and sends the browser to the payment gateway (VNPay's page).
// The gateway sends the customer back to /thanh-toan/ket-qua, which reports the result to the server.
//   const pay = useStartPayment('GS-1024');   pay.start('deposit' | 'remaining')
export function useStartPayment(bookingId) {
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
      window.location.assign(p.redirectUrl); // a full page change: the gateway is another site
    } catch (e) {
      setError(e.message);
      lock.current = false;
      setBusy(false);
    }
  };
  return { start, busy, error };
}
