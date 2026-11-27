import { Routes, Route, Navigate } from 'react-router';
import { RequireAuth, RequireRole, GuestOnly } from './routes/guards';
import Layout from './Layout';
import LoginForm from './auth/LoginForm';
import SignupForm from './auth/SignupForm';
import ReservationsPage from './reservations/ReservationsPage';
import NewReservationPage from './reservations/NewReservationPage';
import EditReservationPage from './reservations/EditReservationPage';
import StaffPage from './staff/StaffPage';
import UsersPage from './admin/UsersPage';


// Placeholders: the real pages come next
const NotFound = () => <h1>Page not found</h1>;

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginForm />} />
        <Route path="/signup" element={<SignupForm />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/reservations" replace />} />
          <Route path="/reservations" element={<ReservationsPage />} />
          <Route path='/reservations/new' element={<NewReservationPage />} />
          <Route path="/reservations/:id/edit" element={<EditReservationPage />} />
          <Route element={<RequireRole roles={['ROLE_MODERATOR', 'ROLE_ADMIN']} />}>
            <Route path="/staff" element={<StaffPage />} />
          </Route>
          <Route element={<RequireRole roles={['ROLE_ADMIN']} />}>
            <Route path="/admin/users" element={<UsersPage />} />
            <Route
              path='/staff/reservations/:id/edit'
              element={<EditReservationPage scope='admin' backTo='/staff' backLabel='Back to all reservations' />}
            />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}