import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Protected from './auth/Protected.jsx';
import AdminConversation from './pages/AdminConversation.jsx';
import AdminInbox from './pages/AdminInbox.jsx';
import Account from './pages/Account.jsx';
import BookingDetail from './pages/BookingDetail.jsx';
import Gallery from './pages/Gallery.jsx';
import MyBookings from './pages/MyBookings.jsx';
import Pay from './pages/Pay.jsx';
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
        <Route path="/my-bookings" element={guard(['customer'], <MyBookings />)} />
        <Route path="/my-bookings/:id" element={guard(['customer'], <BookingDetail />)} />
        <Route path="/my-bookings/:id/gallery" element={guard(['customer'], <Gallery />)} />
        <Route path="/pay/:paymentId" element={guard(['customer'], <Pay />)} />
        <Route path="/account" element={guard(['customer'], <Account />)} />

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