import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api.js';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const notice = location.state?.notice;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/login', { username: username.trim(), password });
      localStorage.setItem('user', JSON.stringify(data.user));
      localStorage.setItem('token', data.token);
      const destination = location.state?.from?.pathname || (data.role === 'admin' ? '/admin' : '/feed');
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'We couldn’t sign you in. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <Link to="/login" className="brand"><span className="brand-mark">v</span><span>vibel</span></Link>
        <div className="auth-copy">
          <p className="eyebrow">A little more connected</p>
          <h1>Your people.<br />Your moments.</h1>
          <p>Share the small things, keep up with your circle, and find a little inspiration in the everyday.</p>
        </div>
        <div className="auth-aside-foot">A calmer corner of the internet.</div>
      </aside>
      <main className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow">Welcome back</p>
          <h2>Sign in to Vibel</h2>
          <p className="auth-intro">Pick up where your community left off.</p>
          {notice && <p className="field-success" role="status">{notice}</p>}
          <form className="auth-form" onSubmit={handleSubmit}>
            <div>
              <label className="field-label" htmlFor="login-username">Username</label>
              <input id="login-username" className="text-input" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div>
              <label className="field-label" htmlFor="login-password">Password</label>
              <input id="login-password" className="text-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p className="field-error" role="alert">{error}</p>}
            <button className="primary-button auth-submit" type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
          </form>
          <p className="auth-footer">New to Vibel? <Link to="/register">Create an account</Link></p>
        </div>
      </main>
    </div>
  );
}
