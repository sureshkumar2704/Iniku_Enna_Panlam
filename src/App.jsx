import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthenticateWithRedirectCallback } from '@clerk/clerk-react';
import AuthPage from './pages/AuthPage';
import DiaryLoader from './components/DiaryLoader';
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const DayPage = lazy(() => import('./pages/DayPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const TodoPage = lazy(() => import('./pages/TodoPage'));
import ProtectedLayout from './components/ProtectedLayout';
import RequireAuth from './components/RequireAuth';

function SignInPage() {
  return <AuthPage mode="sign-in" />;
}

function SignUpPage() {
  return <AuthPage mode="sign-up" />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="auth-page"><DiaryLoader label="Opening your page…" /></div>}>
      <Routes>
        <Route
          path="/sso-callback"
          element={
            <AuthenticateWithRedirectCallback
              signInFallbackRedirectUrl="/"
              signUpFallbackRedirectUrl="/"
              signInForceRedirectUrl="/"
              signUpForceRedirectUrl="/"
            />
          }
        />
        <Route path="/sign-in/*" element={<SignInPage />} />
        <Route path="/sign-up/*" element={<SignUpPage />} />

        <Route element={<RequireAuth />}>
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<CalendarPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/day/:dateKey" element={<DayPage />} />
            <Route path="/todos" element={<TodoPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
