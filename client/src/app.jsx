import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Protected from './auth/Protected.jsx';
import AdminConversation from './pages/AdminConversation.jsx';
import AdminInbox from './pages/AdminInbox.jsx';
import Account from './pages/Account.jsx';
import BookingDetail from './pages/BookingDetail.jsx';
import Gallery from './pages/Gallery.jsx';
import MyBookings from './pages/MyBookings.jsx';
import PayResult from './pages/PayResult.jsx';
import Chat from './pages/Chat.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import AdminBookingDetail from './pages/AdminBookingDetail.jsx';
import AdminBookings from './pages/AdminBookings.jsx';
import StaffHome from './pages/StaffHome.jsx';
import StaffJob from './pages/StaffJob.jsx';
import SuperadminAdmins from './pages/SuperadminAdmins.jsx';
import SuperadminSettings from './pages/SuperadminSettings.jsx';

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
        <Route path="/thanh-toan/ket-qua" element={guard(['customer'], <PayResult />)} />
        <Route path="/account" element={guard(['customer'], <Account />)} />

        <Route path="/admin" element={guard(['admin'], <AdminInbox />)} />
        <Route path="/admin/conversations/:id" element={guard(['admin'], <AdminConversation />)} />
        <Route path="/admin/bookings" element={guard(['admin'], <AdminBookings />)} />
        <Route path="/admin/bookings/:id" element={guard(['admin'], <AdminBookingDetail />)} />

        <Route path="/staff" element={guard(['staff'], <StaffHome />)} />
        <Route path="/staff/jobs/:id" element={guard(['staff'], <StaffJob />)} />

        <Route path="/superadmin" element={guard(['superadmin'], <SuperadminAdmins />)} />
        <Route path="/superadmin/settings" element={guard(['superadmin'], <SuperadminSettings />)} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
