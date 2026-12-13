import { useCallback, useEffect, useState } from 'react';
import api from '../services/api.js';
import './admin.css';

const metrics = [
  { key: 'totalUsers', label: 'Community members', note: 'People in your community', mark: '01' },
  { key: 'totalPosts', label: 'Posts shared', note: 'Moments on the feed', mark: '02' },
  { key: 'totalLikes', label: 'Appreciations', note: 'Ways people connected', mark: '03' },
  { key: 'totalComments', label: 'Conversations', note: 'Replies across posts', mark: '04' },
];

export default function Admin() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/report');
      setReport(data);
    } catch (err) {
      setError(err.response?.data?.message || 'The dashboard data could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const popularUser = report?.maxPopularityUser;
  const popularUsername = popularUser?.username ?? popularUser?.USERNAME ?? popularUser?.Username;
  const popularScore = popularUser?.popularityScore ?? popularUser?.POPULARITYSCORE ?? popularUser?.PopularityScore;
  const engagingPost = report?.maxEngagementPost;
  const engagingContent = engagingPost?.content ?? engagingPost?.CONTENT ?? engagingPost?.Content;
  const engagementRate = engagingPost?.engagementRate ?? engagingPost?.ENGAGEMENTRATE ?? engagingPost?.EngagementRate;
  const engagementLikes = engagingPost?.likesCount ?? engagingPost?.LIKESCOUNT ?? engagingPost?.LikesCount;
  const engagementComments = engagingPost?.commentsCount ?? engagingPost?.COMMENTSCOUNT ?? engagingPost?.CommentsCount;

  return (
    <div className="admin-page">
      <div className="admin-heading-row">
        <div><p className="eyebrow">Vibel overview</p><h1 className="page-heading">Admin dashboard</h1><p className="page-subheading">A snapshot of what’s happening in your community.</p></div>
        <button className="secondary-button" type="button" onClick={fetchReport} disabled={loading}><span className="refresh-mark">↻</span> Refresh</button>
      </div>

      {error && <div className="admin-error" role="alert"><span>{error}</span><button className="secondary-button" type="button" onClick={fetchReport}>Try again</button></div>}

      <div className="metric-grid">
        {metrics.map((metric, index) => (
          <section className={`surface metric-card metric-tone-${index + 1}`} key={metric.key}>
            <div className="metric-top"><span>{metric.label}</span><span className="metric-mark">{metric.mark}</span></div>
            <strong>{loading ? '—' : Number(report?.[metric.key] || 0).toLocaleString()}</strong>
            <small>{metric.note}</small>
          </section>
        ))}
      </div>

      <div className="leader-grid">
        <section className="surface leader-card">
          <div className="leader-card-head"><div><p className="eyebrow">Community favorite</p><h2>Most popular member</h2></div><span className="leader-symbol">✳</span></div>
          {loading ? <p className="leader-placeholder">Loading member…</p> : popularUser ? (
            <div className="leader-person"><div className="avatar leader-avatar">{String(popularUsername || 'M').slice(0, 2).toUpperCase()}</div><div><strong>{popularUsername || 'Member'}</strong><p>{Number(popularScore || 0).toLocaleString()} popularity points</p></div></div>
          ) : <p className="leader-placeholder">No member activity yet.</p>}
        </section>
        <section className="surface leader-card">
          <div className="leader-card-head"><div><p className="eyebrow">Most engaging</p><h2>Community conversation</h2></div><span className="leader-symbol warm">♡</span></div>
          {loading ? <p className="leader-placeholder">Loading post…</p> : engagingPost ? (
            <><p className="leader-post-copy">“{engagingContent || 'Photo post'}”</p><p className="leader-post-meta">Engagement rate <strong>{Number(engagementRate || 0).toFixed(2)}</strong> · {engagementLikes || 0} appreciations · {engagementComments || 0} replies</p></>
          ) : <p className="leader-placeholder">No posts have been shared yet.</p>}
        </section>
      </div>
      <p className="admin-footnote">Statistics update from the latest database records.</p>
    </div>
  );
}
