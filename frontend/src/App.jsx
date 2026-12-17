import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import CustomerDashboard from './pages/CustomerDashboard';
import HostDashboard from './pages/HostDashboard';
import AdminDashboard from './pages/AdminDashboard';
import Home from './pages/Home';
import Register from './pages/Register';

const TempDashboard = ({ title }) => {
  const { user, logout } = useAuth();
  return (
    <div className="container py-5">
      <h2>{title}</h2>
      <p>Logged in as: <strong>{user?.email}</strong> ({user?.role}) | Tenant: <strong>{user?.tenantId}</strong></p>
      <button onClick={logout} className="btn btn-outline-dark btn-sm">Logout</button>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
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
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;