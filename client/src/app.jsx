import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Protected from './auth/Protected.jsx';
import AdminConversation from './pages/AdminConversation.jsx';
import AdminInbox from './pages/AdminInbox.jsx';
import Chat from './pages/Chat.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Placeholder from './pages/Placeholder.jsx';

// One place for every route. FRONTEND.md section 4 is the same table in words.
// A screen is wrapped in <Protected roles={[...]}> unless it is public.
const guard = (roles, element) => <Protected roles={roles}>{element}</Protected>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />

        <Route path="/chat" element={guard(['customer'], <Chat />)} />
        <Route path="/my-bookings" element={guard(['customer'], <Placeholder title="Lịch chụp của tôi" step="G7" />)} />
        <Route path="/my-bookings/:id" element={guard(['customer'], <Placeholder title="Chi tiết booking" step="G7" />)} />
        <Route path="/my-bookings/:id/gallery" element={guard(['customer'], <Placeholder title="Chọn ảnh" step="G9" />)} />
        <Route path="/pay/:paymentId" element={guard(['customer'], <Placeholder title="Thanh toán thử" step="G7" />)} />
        <Route path="/account" element={guard(['customer'], <Placeholder title="Nhắc lịch" step="G7" />)} />

        <Route path="/admin" element={guard(['admin'], <AdminInbox />)} />
        <Route path="/admin/conversations/:id" element={guard(['admin'], <AdminConversation />)} />
        <Route path="/admin/bookings" element={guard(['admin'], <Placeholder title="Booking" step="G10" />)} />
        <Route path="/admin/bookings/:id" element={guard(['admin'], <Placeholder title="Chi tiết booking" step="G10" />)} />

        <Route path="/staff" element={guard(['staff'], <Placeholder title="Công việc của tôi" step="G8" />)} />
        <Route path="/staff/jobs/:id" element={guard(['staff'], <Placeholder title="Chi tiết công việc" step="G8" />)} />

        <Route path="/superadmin" element={guard(['superadmin'], <Placeholder title="Tài khoản admin" step="G11" />)} />
        <Route path="/superadmin/settings" element={guard(['superadmin'], <Placeholder title="Cài đặt hệ thống" step="G11" />)} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}