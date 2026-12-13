-- Promote the account named "admin" after registering it in the app.
UPDATE Users SET Role = 'ADMIN' WHERE LOWER(Username) = 'admin';
COMMIT;
