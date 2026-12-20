import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import SupportChat from './components/SupportChat';
const Login = lazy(() => import('./pages/Login'));
const CustomerDashboard = lazy(() => import('./pages/CustomerDashboard'));
const HostDashboard = lazy(() => import('./pages/HostDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Home = lazy(() => import('./pages/Home'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<div className="container py-5 text-center">Loading serveAdda…</div>}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/" element={<Home />} />

          <Route
            path="/customer"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CustomerDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="/register" element={<Register/>} />
          <Route
            path="/host"
            element={
              <ProtectedRoute allowedRoles={['HOST']}>
                <HostDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
        </Suspense>
        <SupportChat />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
