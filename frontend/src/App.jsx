import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Login from './components/login.jsx';
import Register from './components/register.jsx';
import Feed from './components/feed.jsx';
import Profile from './components/profile.jsx';
import Admin from './components/admin.jsx';
import AppLayout from './components/AppLayout.jsx';

function RequireAuth({ children, adminOnly = false }) {
  const location = useLocation();
  let user = null;
  try { user = JSON.parse(localStorage.getItem('user') || 'null'); } catch { /* invalid local session */ }
  if (!localStorage.getItem('token') || !user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (adminOnly && user.role?.toLowerCase() !== 'admin') return <Navigate to="/feed" replace />;
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route path="/feed" element={<Feed />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin" element={<RequireAuth adminOnly><Admin /></RequireAuth>} />
          <Route path="/post" element={<Navigate to="/feed" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/feed" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
