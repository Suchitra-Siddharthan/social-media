import { useCallback, useEffect, useState } from 'react';
import api from '../services/api.js';
import { prepareImage } from '../services/image.js';
import Avatar from './Avatar.jsx';
import './profile.css';

const emptyProfile = { username: '', email: '', bio: '', location: '', websiteUrl: '', dateOfBirth: null, isPremium: false };
const dateInputValue = (value) => value ? String(value).slice(0, 10) : '';

export default function Profile() {
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const userId = user?.id;
  const [profile, setProfile] = useState(null);
  const [draft, setDraft] = useState(emptyProfile);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pictureData, setPictureData] = useState('');
  const [picturePreview, setPicturePreview] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/profile/${userId}`);
      const loadedProfile = { ...emptyProfile, ...data.profile };
      setProfile(loadedProfile);
      setDraft(loadedProfile);
    } catch (err) {
      setError(err.response?.data?.message || 'We couldn’t load your profile.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get(`/notifications/${userId}`);
      if (data.success) setNotifications([...(data.unread || []), ...(data.read || [])].sort((a, b) => new Date(b.NOTIFICATIONDATE) - new Date(a.NOTIFICATIONDATE)));
    } catch (err) {
      console.error('Could not load notifications:', err);
    }
  }, [userId]);

  useEffect(() => { loadProfile(); loadNotifications(); }, [loadProfile, loadNotifications]);

  const updateField = (event) => {
    setDraft((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
    setNotice('');
  };

  const chooseProfilePicture = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await prepareImage(file);
      setPictureData(dataUrl);
      setPicturePreview(dataUrl);
      setEditing(true);
      setError('');
      setNotice('');
    } catch (err) {
      setError(err.message || 'Could not prepare that image.');
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = { ...draft, dateOfBirth: dateInputValue(draft.dateOfBirth) || null };
      const { data } = await api.put(`/profile/${userId}`, { ...payload, profilePictureData: pictureData || undefined });
      const savedProfile = { ...payload, profilePictureUrl: data.profilePictureUrl || payload.profilePictureUrl };
      setProfile(savedProfile);
      setDraft(savedProfile);
      setPictureData('');
      setPicturePreview('');
      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...savedUser, username: savedProfile.username, email: savedProfile.email, profilePictureUrl: savedProfile.profilePictureUrl }));
      window.dispatchEvent(new Event('vibel:profile-updated'));
      setEditing(false);
      setNotice('Your profile has been updated.');
    } catch (err) {
      setError(err.response?.data?.details || err.response?.data?.error || 'We couldn’t save your changes. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => { setDraft(profile); setPictureData(''); setPicturePreview(''); setEditing(false); setError(''); setNotice(''); };

  const markRead = async (note) => {
    if (Number(note.ISREAD) === 1) return;
    try {
      await api.post(`/notifications/${note.NOTIFICATIONID}/read`);
      setNotifications((current) => current.map((item) => item.NOTIFICATIONID === note.NOTIFICATIONID ? { ...item, ISREAD: 1 } : item));
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update that notification.');
    }
  };

  if (loading) return <div className="loading-state surface">Loading your profile…</div>;
  if (!profile) return <section className="surface empty-state"><h3>Profile unavailable</h3><p>{error}</p><button className="primary-button" type="button" onClick={loadProfile}>Try again</button></section>;

  return (
    <div className="profile-page">
      <div className="profile-heading"><div><p className="eyebrow">Your space</p><h1 className="page-heading">Profile & settings</h1><p className="page-subheading">Keep your details up to date and make this profile yours.</p></div></div>

      <div className="profile-layout">
        <aside className="surface profile-summary">
          <div className="profile-cover"><span>✳</span></div>
          <Avatar className="profile-avatar" src={picturePreview || profile.profilePictureUrl} name={profile.username} />
          <label className="profile-photo-edit">{profile.profilePictureUrl || picturePreview ? 'Change profile photo' : 'Upload profile photo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseProfilePicture} /></label>
          <h2>{profile.username || 'Your name'}</h2>
          <p className="profile-summary-email">{profile.email}</p>
          <span className="member-badge">{user?.role === 'admin' ? 'Administrator' : 'Community member'}</span>
          {profile.location && <p className="profile-location">⌖ &nbsp;{profile.location}</p>}
          {profile.websiteUrl && <a className="profile-website" href={profile.websiteUrl.startsWith('http') ? profile.websiteUrl : `https://${profile.websiteUrl}`} target="_blank" rel="noreferrer">Visit website ↗</a>}
          {profile.bio && <p className="profile-summary-bio">{profile.bio}</p>}
        </aside>

        <section className="surface profile-details">
          <div className="profile-details-head"><div><p className="eyebrow">Personal details</p><h2>About you</h2></div>{!editing && <button type="button" className="secondary-button" onClick={() => { setEditing(true); setNotice(''); }}>Edit profile</button>}</div>
          <form onSubmit={saveProfile}>
            <div className="profile-form-grid">
              <label className="profile-control"><span>Username</span><input className="text-input" name="username" value={draft.username || ''} onChange={updateField} disabled={!editing} required maxLength="50" /></label>
              <label className="profile-control"><span>Email address</span><input className="text-input" name="email" type="email" value={draft.email || ''} onChange={updateField} disabled={!editing} required maxLength="100" /></label>
              <label className="profile-control"><span>Location</span><input className="text-input" name="location" value={draft.location || ''} onChange={updateField} disabled={!editing} maxLength="100" placeholder="Add your city" /></label>
              <label className="profile-control"><span>Date of birth</span><input className="text-input" type="date" name="dateOfBirth" value={dateInputValue(draft.dateOfBirth)} onChange={updateField} disabled={!editing} /></label>
              <label className="profile-control profile-control-wide"><span>About</span><textarea className="text-area" name="bio" value={draft.bio || ''} onChange={updateField} disabled={!editing} maxLength="100" placeholder="A few words about you" /></label>
              <label className="profile-control profile-control-wide"><span>Website</span><input className="text-input" name="websiteUrl" value={draft.websiteUrl || ''} onChange={updateField} disabled={!editing} maxLength="255" placeholder="yourwebsite.com" /></label>
            </div>
            {error && <p className="field-error" role="alert">{error}</p>}
            {notice && <p className="field-success" role="status">{notice}</p>}
            {editing && <div className="profile-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button><button className="secondary-button" type="button" onClick={cancelEdit} disabled={saving}>Cancel</button></div>}
          </form>
        </section>
      </div>

      <section className="surface notification-card">
        <button className="notification-heading" type="button" onClick={() => setShowNotifications((visible) => !visible)} aria-expanded={showNotifications}>
          <span><span className="notification-icon">◉</span><span><strong>Notifications</strong><small>Likes and comments from your community</small></span></span>
          <span className="notification-count">{notifications.filter((item) => Number(item.ISREAD) === 0).length} unread</span>
          <span className="notification-chevron">{showNotifications ? '−' : '+'}</span>
        </button>
        {showNotifications && <div className="notification-list">
          {notifications.length ? notifications.map((note) => <button type="button" key={note.NOTIFICATIONID} className={`notification-row${Number(note.ISREAD) === 0 ? ' notification-unread' : ''}`} onClick={() => markRead(note)}><span className="notification-dot" /><span className="notification-row-copy"><strong>{note.NOTIFICATIONTEXT}</strong><small>{new Date(note.NOTIFICATIONDATE).toLocaleString()}</small></span><span className="notification-row-state">{Number(note.ISREAD) === 0 ? 'Mark read' : 'Read'}</span></button>) : <p className="notification-empty">You’re all caught up.</p>}
        </div>}
      </section>
    </div>
  );
}
