import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import AdminChatPage from '../pages/admin/AdminChatPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div style={{ padding: '40px', textAlign: 'center' }}>Loading workspace...</div>;
  }
  return user ? children : <Navigate to="/login" replace />;
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/admin/chat"
          element={
            <ProtectedRoute>
              <AdminChatPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/admin/chat" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
