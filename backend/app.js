const express = require('express');
const oracledb = require('oracledb');
const cors = require('cors');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const dbConfig = require('./db');
const bcrypt=require('bcrypt');
const jwt=require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const uploadsDir = path.join(__dirname, 'uploads');

// Enable CORS
app.use(cors());
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(uploadsDir, { fallthrough: false, immutable: true, maxAge: '1d' }));

async function saveImageData(imageData) {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(imageData || '');
  if (!match) {
    const error = new Error('Choose a PNG, JPEG, or WebP image.');
    error.statusCode = 400;
    throw error;
  }

  const mimeType = `image/${match[1]}`;
  const bytes = Buffer.from(match[2], 'base64');
  const validSignature = mimeType === 'image/png'
    ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : mimeType === 'image/jpeg'
      ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!bytes.length || bytes.length > 5 * 1024 * 1024 || !validSignature) {
    const error = new Error('Image must be a valid PNG, JPEG, or WebP under 5 MB.');
    error.statusCode = 400;
    throw error;
  }

  const extension = match[1] === 'jpeg' ? 'jpg' : match[1];
  const filename = `${randomUUID()}.${extension}`;
  await fs.mkdir(uploadsDir, { recursive: true });
  const filePath = path.join(uploadsDir, filename);
  await fs.writeFile(filePath, bytes, { flag: 'wx' });
  return { imageUrl: `/uploads/${filename}`, filePath };
}

// Create a connection pool
let pool;
async function initializePool() {
  pool = await oracledb.createPool({
    user: dbConfig.user,
    password: dbConfig.password,
    connectString: dbConfig.connectString,
    poolMin: 1,
    poolMax: 5,
    poolIncrement: 1
  });
  console.log('Connection pool created');
}

// Get a connection from the pool
async function getConnection() {
  try {
    return await pool.getConnection();
  } catch (err) {
    console.error('Error getting connection from pool:', err);
    throw err;
  }
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  // Don't exit the process, just log the error
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // Don't exit the process, just log the error
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  if (pool) {
    try {
      await pool.close(10);
      console.log('Pool closed');
    } catch (err) {
      console.error('Error closing pool:', err);
    }
  }
  process.exit(0);
});

//jwt middleware
function verifyToken(req,res,next){
  const authHeader=req.headers.authorization;
  if(!authHeader)return res.status(401).json({success:false,message:'Access denied'});
  const token=authHeader.split(' ')[1];
  try{
    req.user=jwt.verify(token,JWT_SECRET);
    next();
  }catch(err){
    return res.status(403).json({success:false,message:'Invalid or expired token'});
  }
}

//admin middleware
function verifyAdmin(req,res,next){
  if(String(req.user.role).toUpperCase()!=='ADMIN'){
    return res.status(403).json({success:false,message:'Admin access only'});
  }
  next();
}

// Login Route
// Login Route - Updated with more debugging
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ 
      success: false, 
      message: 'Both username and password are required' 
    });
  }

  let connection;
  try {
    connection = await getConnection();

    const result=await connection.execute(
      `SELECT UserID,Username,Email,Password,Role FROM Users WHERE Username=:username`,
      [username]
    );

    if(result.rows.length===0){
      return res.status(401).json({
        success:false,
        message:'Invalid credentials'
      });
    }
    
    const isMatch=await bcrypt.compare(password,result.rows[0][3]);
    
    if(!isMatch){
      return res.status(401).json({
        success:false,
        message:'Invalid credentials'
      });
    }
    
    const role=String(result.rows[0][4] || 'USER').toLowerCase();
    
    const token=jwt.sign(
      {
        userId:result.rows[0][0],
        username:result.rows[0][1],
        role
      },
      JWT_SECRET,
      {expiresIn:'1d'}
    );
    
    const user={
      id:result.rows[0][0],
      username:result.rows[0][1],
      email:result.rows[0][2],
      role
    };
    
    res.json({
      success:true,
      token,
      role,
      user
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Server error during login' 
    });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (closeErr) {
        console.error('Error closing connection:', closeErr);
      }
    }
  }
});

// Register Route
app.post('/api/register', async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ 
      success: false, 
      message: 'All fields are required' 
    });
  }

  let connection;
  try {
    connection = await getConnection();

    // Check if username or email already exists
    const checkResult = await connection.execute(
      `SELECT 1 FROM Users WHERE Username = :username OR Email = :email`,
      [username, email]
    );

    if (checkResult.rows.length > 0) {
      return res.status(409).json({ 
        success: false, 
        message: 'Username or email already exists' 
      });
    }

    // Insert new user
    const hashedPassword=await bcrypt.hash(password,10);
    
    await connection.execute(
      `INSERT INTO Users (Username, Email, Password, DateJoined, Bio, Location, PopularityScore, Role)
       VALUES (:username, :email, :password, SYSDATE, NULL, NULL, 0, 'USER')`,
      { username, email, password: hashedPassword }
    );
    await connection.commit();
    res.json({ 
      success: true, 
      message: 'Registration successful' 
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Server error during registration' 
    });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (closeErr) {
        console.error('Error closing connection:', closeErr);
      }
    }
  }
});

//feed route
// Feed Route - Get all posts with popularity and engagement scores
app.get('/api/feed', async (req, res) => {
  let connection;

  try {
    connection = await getConnection();

    const result = await connection.execute(
      `SELECT p.PostID, p.UserID, p.Content, p.PostDate, p.LikesCount,
              p.CommentsCount, u.Username, p.ImageURL, up.ProfilePictureURL,
              p.EngagementRate AS Popularity_Score,
              u.PopularityScore AS Engagement_Score
       FROM Post p
       JOIN Users u ON u.UserID = p.UserID
       LEFT JOIN UserProfile up ON up.UserID = u.UserID
       ORDER BY u.PopularityScore DESC, p.EngagementRate DESC, p.PostDate DESC`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    const posts = result.rows.map(row => ({
      postid: row.POSTID,
      userid: row.USERID,
      content: row.CONTENT?.trim() || '',
      postdate: row.POSTDATE,
      likescount: row.LIKESCOUNT,
      commentscount: row.COMMENTSCOUNT,
      username: row.USERNAME,
      imageUrl: row.IMAGEURL,
      avatarUrl: row.PROFILEPICTUREURL,
      popularity_score: row.POPULARITY_SCORE,
      engagement_score: row.ENGAGEMENT_SCORE
    }));

    res.json({ posts });

  } catch (error) {
    console.error('Fetch posts error:', error);

    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });

  } finally {

    if (connection) {

      try {
        await connection.close();
      } catch (closeErr) {
        console.error('Error closing connection:', closeErr);
      }

    }

  }

});


//posting route
app.post('/api/posts', async (req, res) => {
  const { content = '', userId, imageData = null } = req.body;
  let connection;
  let savedImagePath;

  try {
    const trimmedContent = content.trim();
    if (!trimmedContent && !imageData) {
      return res.status(400).json({ success: false, message: 'Add text or a photo to your post.' });
    }
    if (trimmedContent.length > 100) {
      return res.status(400).json({ success: false, message: 'Post text must be 100 characters or fewer.' });
    }
    if (!Number.isInteger(Number(userId)) || Number(userId) <= 0) {
      return res.status(400).json({ success: false, message: 'A valid user is required to post.' });
    }

    let imageUrl = null;
    if (imageData) {
      const savedImage = await saveImageData(imageData);
      savedImagePath = savedImage.filePath;
      imageUrl = savedImage.imageUrl;
    }

    connection = await oracledb.getConnection(dbConfig);

    const result = await connection.execute(
      `INSERT INTO Post (Content, UserID, PostDate, LikesCount, CommentsCount, EngagementRate, ImageURL)
       VALUES (:content, :userId, SYSTIMESTAMP, 0, 0, 0, :imageUrl)
       RETURNING PostID INTO :postId`,
      {
        content: trimmedContent || ' ',
        userId: Number(userId),
        imageUrl,
        postId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT }
      }
    );

    await connection.commit();
    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      postId: result.outBinds.postId[0],
      imageUrl
    });
  } catch (err) {
    if (savedImagePath) await fs.unlink(savedImagePath).catch(() => {});
    console.error('Error creating post:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Failed to create post' });
  } finally {
    if (connection) await connection.close();
  }
});

//like and comment route
app.post('/api/posts/like/:userId/:postId', async (req, res) => {
  const { userId, postId } = req.params;
  const connection = await oracledb.getConnection(dbConfig);

  try {
    // Check if the post exists
    const postResult = await connection.execute(
      `SELECT PostID FROM Post WHERE PostID = :postId`,
      { postId: parseInt(postId) }
    );

    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Check if user has already liked the post
    const likeCheck = await connection.execute(
      `SELECT * FROM PostLike WHERE UserID = :userId AND PostID = :postId`,
      { userId: parseInt(userId), postId: parseInt(postId) }
    );

    if (likeCheck.rows.length > 0) {
      return res.status(400).json({ error: 'Post already liked' });
    }

    // Insert the like
    await connection.execute(
      `INSERT INTO PostLike (UserID, PostID, LikeDate) 
       VALUES (:userId, :postId, SYSTIMESTAMP)`,
      { userId: parseInt(userId), postId: parseInt(postId) }
    );

    // Get the updated like count
    const likeCountResult = await connection.execute(
      `SELECT LikesCount FROM Post WHERE PostID = :postId`,
      { postId: parseInt(postId) }
    );

    await connection.commit();
    res.json({ 
      success: true, 
      likesCount: likeCountResult.rows[0][0] 
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error liking post:', error);
    res.status(500).json({ error: 'Error liking post' });
  } finally {
        await connection.close();
  }
});



//comment router
// Get all comments for a post
app.get('/api/posts/:postid/comments', async (req, res) => {
  const { postid } = req.params;

  if (!postid) {
    return res.status(400).json({ message: 'Post ID is required' });
  }

  let connection;
  try {
    connection = await getConnection();
    
    const result = await connection.execute(
      `SELECT c.COMMENTID, c.POSTID, c.USERID, c.COMMENTTEXT, c.COMMENTDATE, 
              u.USERNAME, u.POPULARITYSCORE
       FROM POSTCOMMENT c
       JOIN USERS u ON c.USERID = u.USERID
       WHERE c.POSTID = :postid
       ORDER BY c.COMMENTDATE DESC`,
      [postid]
    );

    const comments = result.rows.map(row => ({
      commentId: row[0],
      postId: row[1],
      userId: row[2],
      commentText: row[3],
      commentDate: row[4],
      username: row[5],
      popularityScore: row[6]
    }));

    res.status(200).json({ success: true, comments });
  } catch (error) {
    console.error('Error fetching comments:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch comments' });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (error) {
        console.error('Error closing connection:', error);
      }
    }
  }
});

// Add a new comment to a post
app.post('/api/posts/:postid/comments', async (req, res) => {
  const { postid } = req.params;
  const { userid, commenttext } = req.body;

  if (!postid || !userid || !commenttext) {
    return res.status(400).json({ 
      success: false,
      message: 'Post ID, User ID, and Comment Text are required' 
    });
  }

  let connection;
  try {
    connection = await getConnection();
    
    // Using direct INSERT instead of stored procedure for simplicity
    const result = await connection.execute(
      `INSERT INTO PostComment (PostID, UserID, CommentText, CommentDate)
       VALUES (:postid, :userid, :commenttext, SYSTIMESTAMP)
       RETURNING CommentID INTO :commentid`,
      {
        postid: Number(postid),
        userid: Number(userid),
        commenttext,
        commentid: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT }
      }
    );
    await connection.commit();

    const newCommentId = result.outBinds.commentid[0];
    
    res.status(201).json({ 
      success: true,
      message: 'Comment added successfully',
      commentId: newCommentId
    });
  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to add comment' 
    });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (error) {
        console.error('Error closing connection:', error);
      }
    }
  }
});




//profile router
app.get('/api/profile/:userId', async (req, res) => {
  const { userId } = req.params;
  let connection;

  try {
    connection = await getConnection();

    const result = await connection.execute(
      `SELECT u.Username, u.Email, u.DateJoined, u.Bio, u.Location,
              u.PopularityScore, up.ProfilePictureURL, up.WebsiteURL,
              up.DateOfBirth, up.IsPremium
       FROM Users u
       LEFT JOIN UserProfile up ON up.UserID = u.UserID
       WHERE u.UserID = :userId`,
      { userId: Number(userId) },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    const rows = result.rows;

    if (!rows || rows.length === 0) {
      return res.status(404).json({ 
        success: false,
        message: 'Profile not found' 
      });
    }

    const profile = rows[0];

    res.json({
      success: true,
      profile: {
        username: profile.USERNAME || '',
        email: profile.EMAIL || '',
        bio: profile.BIO || '',
        location: profile.LOCATION || '',
        profilePictureUrl: profile.PROFILEPICTUREURL || '',
        websiteUrl: profile.WEBSITEURL || '',
        dateOfBirth: profile.DATEOFBIRTH ? new Date(profile.DATEOFBIRTH).toISOString().split('T')[0] : null,
        isPremium: Number(profile.ISPREMIUM) === 1,
        popularityScore: profile.POPULARITYSCORE || 0,
        dateJoined: profile.DATEJOINED ? new Date(profile.DATEJOINED).toISOString() : null
      }
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error',
      error: error.message 
    });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (closeErr) {
        console.error('Error closing connection:', closeErr);
      }
    }
  }
});



// Profile update route
// Express Route (Node.js) - app.put('/api/profile/:userId')
app.put('/api/profile/:userId', async (req, res) => {
  const userId = req.params.userId;
  const {
    username,
    email,
    bio,
    location,
    profilePictureData,
    profilePictureUrl,
    websiteUrl,
    dateOfBirth,
    isPremium
  } = req.body;

  let connection;
  let savedProfileImagePath;
  try {
    connection = await getConnection();
    let storedProfilePictureUrl = profilePictureUrl || null;
    if (profilePictureData) {
      const savedImage = await saveImageData(profilePictureData);
      storedProfilePictureUrl = savedImage.imageUrl;
      savedProfileImagePath = savedImage.filePath;
    }
    const userBinds = {
      userId: Number(userId), username, email, bio, location
    };
    const profileBinds = {
      userId: Number(userId),
      profilePictureUrl: storedProfilePictureUrl, websiteUrl, dateOfBirth: dateOfBirth || null,
      isPremium: isPremium ? 1 : 0
    };

    const userUpdate = await connection.execute(
      `UPDATE Users
       SET Username = :username,
           Email = :email,
           Bio = :bio,
           Location = :location
       WHERE UserID = :userId`,
      userBinds
    );
    if (userUpdate.rowsAffected === 0) {
      throw new Error('User profile was not found. Please sign in again.');
    }

    const profileUpdate = await connection.execute(
      `UPDATE UserProfile
       SET ProfilePictureURL = :profilePictureUrl,
           WebsiteURL = :websiteUrl,
           DateOfBirth = TO_DATE(:dateOfBirth, 'YYYY-MM-DD'),
           IsPremium = :isPremium
       WHERE UserID = :userId`,
      profileBinds
    );
    if (profileUpdate.rowsAffected === 0) {
      await connection.execute(
        `INSERT INTO UserProfile (UserID, ProfilePictureURL, WebsiteURL, DateOfBirth, IsPremium)
         VALUES (:userId, :profilePictureUrl, :websiteUrl,
                 TO_DATE(:dateOfBirth, 'YYYY-MM-DD'), :isPremium)`,
        profileBinds
      );
    }
    await connection.commit();
    res.status(200).json({ message: 'Profile updated successfully', profilePictureUrl: storedProfilePictureUrl });
  } catch (err) {
    if (savedProfileImagePath) await fs.unlink(savedProfileImagePath).catch(() => {});
    console.error('Error updating profile:', err);
    res.status(err.statusCode || 500).json({
      error: 'Failed to update profile',
      details: err.message
    });
  } finally {
    if (connection) await connection.close();
  }
});

//notification route
// GET /api/notifications/:userId
app.get('/api/notifications/:userId', async (req, res) => {
  const { userId } = req.params;

  try {
    const connection = await getConnection();

    // Get all unread notifications
    const unreadResult = await connection.execute(
      `SELECT * FROM Notification WHERE UserID = :userId AND IsRead = 0 ORDER BY notificationdate DESC`,
      [userId],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    // Get all read notifications
    const readResult = await connection.execute(
      `SELECT * FROM Notification WHERE UserID = :userId AND IsRead = 1 ORDER BY notificationdate DESC`,
      [userId],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    await connection.close();

    res.json({
      success: true,
      unread: unreadResult.rows,
      read: readResult.rows
    });
  } catch (err) {
    console.error('Error fetching notifications:', err);
    res.status(500).json({ 
      success: false,
      error: 'Failed to fetch notifications' 
    });
  }
});

// Mark notification as read
app.post('/api/notifications/:notificationId/read', async (req, res) => {
  const { notificationId } = req.params;

  try {
    const connection = await getConnection();

    // Execute the stored procedure
    await connection.execute(
      `BEGIN mark_notification_as_read(:id); END;`,
      { id: notificationId }
    );

    await connection.commit();

    // Get the updated notification to confirm it was marked as read
    const result = await connection.execute(
      `SELECT * FROM Notification WHERE NotificationID = :id`,
      [notificationId],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    await connection.close();

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Notification not found'
      });
    }

    res.json({ 
      success: true, 
      message: 'Notification marked as read',
      notification: result.rows[0]
    });
  } catch (err) {
    console.error('Error marking notification as read:', err);
    res.status(500).json({ 
      success: false,
      error: 'Failed to mark notification as read' 
    });
  }
});

//report route
app.get('/api/report', verifyToken, verifyAdmin, async (req, res) => {
  let connection;
  try {
    connection = await getConnection();

    // Get total number of users
    const totalUsersResult = await connection.execute(
      `SELECT COUNT(*) AS total_users FROM Users`
    );
    const totalUsers = totalUsersResult.rows[0][0];
    const totalPosts=(await connection.execute(`SELECT COUNT(*) FROM Post`)).rows[0][0];
    const totalLikes=(await connection.execute(`SELECT COUNT(*) FROM PostLike`)).rows[0][0];
    const totalComments=(await connection.execute(`SELECT COUNT(*) FROM PostComment`)).rows[0][0];

    const popularityIdResult = await connection.execute(
      `SELECT Get_User_With_Max_Popularity() FROM dual`
    );
    const popularityUserId = popularityIdResult.rows[0]?.[0];
    let maxPopularityUser = null;
    if (popularityUserId != null) {
      const popularityUserResult = await connection.execute(
        `SELECT UserID, Username, Email, PopularityScore, DateJoined, Bio, Location
         FROM Users WHERE UserID = :userId`,
        { userId: popularityUserId },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      const row = popularityUserResult.rows[0];
      maxPopularityUser = row ? {
        UserID: row.USERID,
        Username: row.USERNAME,
        Email: row.EMAIL,
        PopularityScore: row.POPULARITYSCORE,
        DateJoined: row.DATEJOINED,
        Bio: row.BIO,
        Location: row.LOCATION
      } : null;
    }

    const engagementPostIdResult = await connection.execute(
      `SELECT Get_Post_With_Max_Engagement() FROM dual`
    );
    const engagementPostId = engagementPostIdResult.rows[0]?.[0];
    let maxEngagementPost = null;
    if (engagementPostId != null) {
      const engagementPostResult = await connection.execute(
        `SELECT PostID, UserID, Content, PostDate, LikesCount, CommentsCount, EngagementRate
         FROM Post WHERE PostID = :postId`,
        { postId: engagementPostId },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      const row = engagementPostResult.rows[0];
      maxEngagementPost = row ? {
        PostID: row.POSTID,
        UserID: row.USERID,
        Content: row.CONTENT,
        PostDate: row.POSTDATE,
        LikesCount: row.LIKESCOUNT,
        CommentsCount: row.COMMENTSCOUNT,
        EngagementRate: row.ENGAGEMENTRATE
      } : null;
    }

    res.json({
      success:true,
      totalUsers,
      totalPosts,
      totalLikes,
      totalComments,
      maxPopularityUser,
      maxEngagementPost
    });

  } catch (error) {
    console.error('Error fetching report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate report'
    });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (error) {
        console.error('Error closing connection:', error);
      }
    }
  }
});

async function startServer() {
  if (
    !dbConfig.user ||
    !dbConfig.password ||
    /^your_/i.test(dbConfig.user) ||
    /^your_/i.test(dbConfig.password)
  ) {
    throw new Error('Replace the DB_USER and DB_PASSWORD examples in backend/.env with your Oracle credentials.');
  }
  if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error('Set JWT_SECRET to a private value of at least 32 characters in backend/.env.');
  }

  await initializePool();
  const connection = await getConnection();
  await connection.close();
  console.log('Database connection verified');

  const server = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  server.on('error', (err) => {
    console.error('Server error:', err);
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use`);
      process.exit(1);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});


