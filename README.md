# Vibel

Vibel is a social media application built with React, Express, Node.js, and Oracle Database. Members can share text and photos, like and comment on posts, manage a profile, and receive notifications. Admins can view community analytics.

## Features

- Account registration and login with bcrypt password hashing and JWT sessions
- Database-backed `USER` and `ADMIN` roles
- Responsive feed with photo posts, likes, and comments
- Profile editing, profile photos, and notifications
- Admin dashboard with community totals, top popularity member, and top engagement post
- Oracle SQL procedures, functions, and triggers for database coursework

## Requirements

- Node.js and npm
- Oracle Database, configured with a service reachable by the backend
- An Oracle schema with permission to create or update the project tables and routines

The default Oracle connection string is `localhost:1521/XEPDB1`.

## Run locally

### 1. Configure the backend

From the project folder:

```cmd
cd backend
copy .env.example .env
```

Edit `backend/.env` and set:

```dotenv
DB_USER=your_oracle_schema
DB_PASSWORD=your_oracle_password
DB_CONNECT_STRING=localhost:1521/XEPDB1
JWT_SECRET=replace_with_a_private_random_secret_at_least_32_characters_long
```

Keep `.env` private; it is ignored by Git. Do not commit real database credentials or JWT secrets.

Install dependencies and start the API:

```cmd
npm install
npm start
```

The backend runs at `http://localhost:3000`. Leave this terminal open.

### 2. Set up the database

For a new schema, connect to the application schema and run `backend/db/scripts/createTables.sql`. Then run `backend/db/scripts/triggers.sql` for likes, comments, popularity, and notifications. The API uses direct SQL for its main registration, feed, post, comment, profile, and report operations; the PL/SQL procedures in `procedures.sql` are retained as project examples.

Run `backend/db/scripts/adminAnalytics.sql` to create the two Oracle functions used by the admin dashboard:

- `Get_User_With_Max_Popularity`
- `Get_Post_With_Max_Engagement`

For an existing database, run these migrations as the schema owner:

- `addUserRole.sql` adds `Users.Role`, defaults accounts to `USER`, and promotes an existing account named `admin`.
- `addPostImage.sql` adds `Post.ImageURL` for photo posts.

Profile pictures use the existing `UserProfile.ProfilePictureURL` column.

In SQL*Plus, script paths are relative to the folder where SQL*Plus was started. You can use the full path, for example:

```sql
@C:\path\to\social-media-main\backend\db\scripts\createTables.sql
```

Replace `C:\path\to\social-media-main` with the folder where you saved the project. Run the SQL scripts while connected to the same schema configured in `backend/.env`.

### 3. Create or reset the admin account

There is no default admin password. After the role column exists, open a second Command Prompt in `backend` and run:

```cmd
node manageAdmin.js
```

The script prompts for an email and a new password, then creates the `admin` account with role `ADMIN` or resets the existing account. It stores a bcrypt hash, not the plain password. Use the password entered at the prompt to sign in.

### 4. Start the frontend

Open a second terminal in the project folder:

```cmd
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`. If that port is occupied, use the alternate URL Vite prints. The backend must be running for database features to work.

## Photo uploads

Post photos and profile pictures accept PNG, JPEG, or WebP images. The frontend resizes and compresses images before upload; the backend validates files up to 5 MB and stores them in `backend/uploads/`. The database stores the image path. Keep the `backend/uploads/` folder when moving or backing up the application, since it contains the uploaded image files.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/register` | Register a regular user |
| `POST` | `/api/login` | Sign in and receive a JWT |
| `GET` | `/api/feed` | Load posts and author profile photos |
| `POST` | `/api/posts` | Create a text or photo post |
| `POST` | `/api/posts/like/:userId/:postId` | Like a post |
| `GET` | `/api/posts/:postId/comments` | Load post comments |
| `POST` | `/api/posts/:postId/comments` | Add a comment |
| `GET` | `/api/profile/:userId` | Load a profile |
| `PUT` | `/api/profile/:userId` | Update profile details or picture |
| `GET` | `/api/notifications/:userId` | Load notifications |
| `POST` | `/api/notifications/:notificationId/read` | Mark a notification as read |
| `GET` | `/api/report` | Load admin analytics; requires an admin JWT |

`POST /api/posts` accepts JSON containing `content`, `userId`, and optional `imageData` (a data URL). `PUT /api/profile/:userId` accepts profile fields and optional `profilePictureData`.

## Project structure

```text
social-media-main/
├── backend/
│   ├── app.js
│   ├── db.js
│   ├── manageAdmin.js
│   └── db/scripts/
├── frontend/
│   └── src/
│       ├── components/
│       ├── services/
│       ├── App.jsx
│       └── index.css
├── .gitignore
└── README.md
```

## Useful checks

```cmd
cd backend
npm run check
```

```cmd
cd frontend
npm run lint
npm run build
```

## License

This project was developed for educational and learning purposes.
