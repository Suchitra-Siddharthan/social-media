import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api.js';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/register', { ...form, username: form.username.trim(), email: form.email.trim() });
      navigate('/login', { replace: true, state: { notice: 'Your account is ready. Sign in to continue.' } });
    } catch (err) {
      setError(err.response?.data?.message || 'We couldn’t create your account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <Link to="/login" className="brand"><span className="brand-mark">v</span><span>vibel</span></Link>
        <div className="auth-copy">
          <p className="eyebrow">Make room for good things</p>
          <h1>Bring your<br />circle closer.</h1>
          <p>A simple place to share photos, thoughts, and the little moments worth remembering.</p>
        </div>
        <div className="auth-aside-foot">Your space. Your pace.</div>
      </aside>
      <main className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow">Join the community</p>
          <h2>Create your account</h2>
          <p className="auth-intro">A few details and you’re in.</p>
          <form className="auth-form" onSubmit={handleSubmit}>
            <div>
              <label className="field-label" htmlFor="register-username">Username</label>
              <input id="register-username" className="text-input" name="username" autoComplete="username" value={form.username} onChange={handleChange} minLength="3" maxLength="50" required />
            </div>
            <div>
              <label className="field-label" htmlFor="register-email">Email</label>
              <input id="register-email" className="text-input" name="email" type="email" autoComplete="email" value={form.email} onChange={handleChange} maxLength="100" required />
            </div>
            <div>
              <label className="field-label" htmlFor="register-password">Password</label>
              <input id="register-password" className="text-input" name="password" type="password" autoComplete="new-password" value={form.password} onChange={handleChange} minLength="8" required />
              <small className="field-hint">Use at least 8 characters.</small>
            </div>
            {error && <p className="field-error" role="alert">{error}</p>}
            <button className="primary-button auth-submit" type="submit" disabled={loading}>{loading ? 'Creating account…' : 'Create account'}</button>
          </form>
          <p className="auth-footer">Already have an account? <Link to="/login">Sign in</Link></p>
        </div>
      </main>
    </div>
  );
}
