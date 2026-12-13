import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { assetUrl } from '../services/api.js';
import { prepareImage } from '../services/image.js';
import Avatar from './Avatar.jsx';
import './feed.css';

export default function Feed() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [content, setContent] = useState('');
  const [imageData, setImageData] = useState('');
  const [imageName, setImageName] = useState('');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');
  const [expandedComments, setExpandedComments] = useState({});
  const [commentsDraft, setCommentsDraft] = useState({});
  const [likedPosts, setLikedPosts] = useState({});
  const [actionError, setActionError] = useState('');
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  const fetchPosts = useCallback(async () => {
    setLoadError('');
    try {
      const { data } = await api.get('/feed');
      setPosts(data.posts || []);
    } catch (error) {
      console.error('Error fetching posts:', error);
      setLoadError(error.response?.data?.error || 'We couldn’t load the feed. Check that the backend and Oracle are running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const handleImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPostError('');
    try {
      setImageData(await prepareImage(file));
      setImageName(file.name);
    } catch (error) {
      setPostError(error.message);
    }
  };

  const handlePost = async (event) => {
    event.preventDefault();
    if (!content.trim() && !imageData) {
      setPostError('Add a thought or a photo before sharing.');
      return;
    }
    setPosting(true);
    setPostError('');
    try {
      await api.post('/posts', { content: content.trim(), userId: user.id, imageData: imageData || null });
      setContent('');
      setImageData('');
      setImageName('');
      await fetchPosts();
    } catch (error) {
      setPostError(error.response?.data?.message || 'Your post could not be shared. Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (post) => {
    const alreadyLiked = Boolean(likedPosts[post.postid]);
    setActionError('');
    try {
      const { data } = await api.post(`/posts/like/${user.id}/${post.postid}`);
      setLikedPosts((current) => ({ ...current, [post.postid]: !alreadyLiked }));
      setPosts((current) => current.map((item) => item.postid === post.postid ? { ...item, likescount: data.likesCount } : item));
    } catch (error) {
      setActionError(error.response?.data?.error || 'Could not update that like.');
    }
  };

  const toggleComments = async (post) => {
    const isOpen = Boolean(expandedComments[post.postid]);
    setExpandedComments((current) => ({ ...current, [post.postid]: !isOpen }));
    if (isOpen || post.comments) return;
    try {
      const { data } = await api.get(`/posts/${post.postid}/comments`);
      setPosts((current) => current.map((item) => item.postid === post.postid ? { ...item, comments: data.comments || [] } : item));
    } catch {
      setActionError('Could not load comments for this post.');
    }
  };

  const handleComment = async (post) => {
    const commenttext = (commentsDraft[post.postid] || '').trim();
    if (!commenttext) return;
    try {
      const { data } = await api.post(`/posts/${post.postid}/comments`, { userid: user.id, commenttext });
      const comment = { commentid: data.commentId, userid: user.id, commenttext, commentdate: new Date().toISOString(), username: user.username };
      setPosts((current) => current.map((item) => item.postid === post.postid
        ? { ...item, commentscount: Number(item.commentscount || 0) + 1, comments: [...(item.comments || []), comment] }
        : item));
      setCommentsDraft((current) => ({ ...current, [post.postid]: '' }));
    } catch (error) {
      setActionError(error.response?.data?.message || 'Could not add your comment.');
    }
  };

  if (loading) return <div className="loading-state surface">Gathering the latest posts…</div>;

  return (
    <div className="feed-page">
      <section className="feed-welcome">
        <div>
          <p className="eyebrow">Your community, in one place</p>
          <h1 className="page-heading">Good to see you, {user?.username || 'friend'}.</h1>
          <p className="page-subheading">A little catch-up with your people.</p>
        </div>
        <div className="welcome-art" aria-hidden="true"><span>✳</span><span>●</span><span>✦</span></div>
      </section>

      <div className="feed-layout">
        <aside className="feed-side-left">
          <section className="surface mini-profile">
            <div className="mini-profile-cover" />
            <Avatar className="mini-avatar" name={user?.username} src={user?.profilePictureUrl} />
            <h2>{user?.username || 'Your profile'}</h2>
            <p>{user?.email || 'Make yourself at home.'}</p>
            <Link className="secondary-button mini-profile-link" to="/profile">View profile</Link>
          </section>
          <section className="side-note">
            <span className="side-note-icon">✳</span>
            <div><strong>Share a moment</strong><p>Your photos and thoughts make this space yours.</p></div>
          </section>
        </aside>

        <section className="feed-stream" aria-label="Community feed">
          <form className="surface composer" onSubmit={handlePost}>
            <div className="composer-top">
              <Avatar name={user?.username} src={user?.profilePictureUrl} />
              <textarea className="text-area composer-input" maxLength="100" value={content} onChange={(e) => { setContent(e.target.value); setPostError(''); }} placeholder="What’s on your mind?" aria-label="Post text" />
            </div>
            {imageData && (
              <div className="image-preview-wrap">
                <img className="image-preview" src={imageData} alt="Selected post preview" />
                <div className="image-preview-caption"><span>{imageName}</span><button type="button" className="remove-image" onClick={() => { setImageData(''); setImageName(''); }}>Remove photo</button></div>
              </div>
            )}
            {postError && <p className="field-error composer-error" role="alert">{postError}</p>}
            <div className="composer-bottom">
              <label className="attach-photo">
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImage} />
                <span className="attach-icon">＋</span><span>Add a photo</span>
              </label>
              <span className="character-count">{content.length}/100</span>
              <button className="primary-button share-button" type="submit" disabled={posting}>{posting ? 'Sharing…' : 'Share post'}</button>
            </div>
          </form>

          <div className="stream-heading"><h2>Latest moments</h2><button className="quiet-button" type="button" onClick={fetchPosts}>Refresh</button></div>
          {actionError && <p className="field-error" role="alert">{actionError}</p>}
          {loadError ? (
            <section className="surface empty-state"><h3>The feed is unavailable</h3><p>{loadError}</p><button className="primary-button" type="button" onClick={fetchPosts}>Try again</button></section>
          ) : posts.length === 0 ? (
            <section className="surface empty-state"><span className="empty-mark">✳</span><h3>Your feed starts here</h3><p>Share a photo or a thought and kick off the conversation.</p></section>
          ) : (
            <div className="post-list">
              {posts.map((post) => (
                <article className="surface post-card" key={post.postid}>
                  <header className="post-card-header">
                    <Avatar className="post-avatar" name={post.username || `U${post.userid}`} src={post.avatarUrl} />
                    <div className="post-author"><strong>{post.username || `Member ${post.userid}`}</strong><time>{post.postdate ? new Date(post.postdate).toLocaleString() : 'Just now'}</time></div>
                    <button className="post-more" type="button" aria-label="Post options">···</button>
                  </header>
                  {post.content && <p className="post-copy">{post.content}</p>}
                  {post.imageUrl && <img className="post-image" src={assetUrl(post.imageUrl)} alt={`Photo shared by ${post.username || 'a member'}`} loading="lazy" />}
                  <div className="post-metrics"><span>{post.likescount || 0} appreciations</span><span>{post.commentscount || 0} comments</span></div>
                  <div className="post-actions-row">
                    <button className={`post-action${likedPosts[post.postid] ? ' post-action-liked' : ''}`} type="button" onClick={() => handleLike(post)}><span>♡</span> Appreciate</button>
                    <button className="post-action" type="button" onClick={() => toggleComments(post)}><span>◌</span> Comment</button>
                  </div>
                  {expandedComments[post.postid] && (
                    <div className="comments-panel">
                      {(post.comments || []).map((comment) => <div className="comment-row" key={comment.commentid}><Avatar className="comment-avatar" name={comment.username || 'Member'} /><div className="comment-bubble"><strong>{comment.username || `Member ${comment.userid}`}</strong><p>{comment.commenttext}</p></div></div>)}
                      <form className="comment-compose" onSubmit={(e) => { e.preventDefault(); handleComment(post); }}>
                        <input className="text-input" value={commentsDraft[post.postid] || ''} onChange={(e) => setCommentsDraft((current) => ({ ...current, [post.postid]: e.target.value }))} placeholder="Write a thoughtful reply…" aria-label="Write a comment" />
                        <button type="submit" className="secondary-button">Reply</button>
                      </form>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <aside className="feed-side-right">
          <section className="surface community-card">
            <p className="eyebrow">A little reminder</p>
            <h3>Good conversations start small.</h3>
            <p>Leave a kind word, share a snapshot, or just enjoy the scroll.</p>
            <div className="community-dots"><span /><span /><span /><span /></div>
          </section>
          <p className="feed-footnote">Vibel · Share your day, your way.</p>
        </aside>
      </div>
    </div>
  );
}
