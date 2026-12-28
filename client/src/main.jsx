import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext.jsx';
import App from './app.jsx';
import './styles.css';

// No StrictMode: in development it runs every effect twice, which would send
// every request twice. The rules ask for one request per thing a screen loads.
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
    </AuthProvider>
  </BrowserRouter>,
);
