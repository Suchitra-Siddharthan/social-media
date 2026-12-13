import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import api from '../services/api.js';
import Avatar from './Avatar.jsx';

function readUser() {
  try { return JSON.parse(localStorage.getItem('user') || 'null'); }
  catch { return null; }
}

export default function AppLayout() {
  const [user, setUser] = useState(readUser);
  const navigate = useNavigate();
  const userId = user?.id;

  useEffect(() => {
    const refreshUser = () => setUser(readUser());
    window.addEventListener('vibel:profile-updated', refreshUser);
    let cancelled = false;
    if (userId) {
      api.get(`/profile/${userId}`).then(({ data }) => {
        if (cancelled || !data.profile) return;
        const current = readUser() || { id: userId };
        const latest = { ...current, username: data.profile.username || current.username, email: data.profile.email || current.email, profilePictureUrl: data.profile.profilePictureUrl || '' };
        localStorage.setItem('user', JSON.stringify(latest));
        setUser(latest);
      }).catch(() => {});
    }
    return () => { cancelled = true; window.removeEventListener('vibel:profile-updated', refreshUser); };
  }, [userId]);

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/feed" className="brand" aria-label="Vibel home">
            <span className="brand-mark">v</span><span>vibel</span>
          </NavLink>
          <nav className="main-nav" aria-label="Main navigation">
            <NavLink to="/feed" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>Home</NavLink>
            <NavLink to="/profile" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>My profile</NavLink>
            {user?.role?.toLowerCase() === 'admin' && <NavLink to="/admin" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>Dashboard</NavLink>}
          </nav>
          <div className="topbar-user">
            <Avatar src={user?.profilePictureUrl} name={user?.username} className="user-avatar" />
            <span className="user-label">{user?.username || 'Member'}</span>
            <button className="logout-button" type="button" onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="app-main"><Outlet /></main>
    </div>
  );
}
