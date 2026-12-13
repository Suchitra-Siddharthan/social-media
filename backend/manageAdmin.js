const readline = require('node:readline');
const oracledb = require('oracledb');
const bcrypt = require('bcrypt');
const dbConfig = require('./db');

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => {
    rl.close();
    resolve(answer.trim());
  }));
}

function askHidden(question) {
  const input = process.stdin;
  const output = process.stdout;
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    return ask(`${question} (input will be visible): `);
  }

  return new Promise((resolve, reject) => {
    let value = '';
    const onData = (chunk) => {
      const key = chunk.toString();
      if (key === '\u0003') {
        input.setRawMode(false);
        input.removeListener('data', onData);
        output.write('\n');
        reject(new Error('Cancelled'));
        return;
      }
      if (key === '\r' || key === '\n') {
        input.setRawMode(false);
        input.removeListener('data', onData);
        output.write('\n');
        resolve(value);
        return;
      }
      if (key === '\u0008' || key === '\u007f') {
        if (value.length) {
          value = value.slice(0, -1);
          output.write('\b \b');
        }
        return;
      }
      if (key >= ' ' && key !== '\u007f') {
        value += key;
        output.write('*');
      }
    };

    output.write(question);
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

async function main() {
  let connection;
  try {
    const email = await ask('Admin email [admin@local.test]: ') || 'admin@local.test';
    const password = await askHidden('New admin password (12+ characters): ');
    if (password.length < 12) {
      throw new Error('Use a password with at least 12 characters.');
    }

    connection = await oracledb.getConnection(dbConfig);
    const roleColumn = await connection.execute(
      `SELECT COUNT(*) FROM USER_TAB_COLUMNS WHERE TABLE_NAME='USERS' AND COLUMN_NAME='ROLE'`
    );
    if (roleColumn.rows[0][0] === 0) {
      throw new Error('The USERS table has no ROLE column. Run db/scripts/addUserRole.sql first.');
    }

    const existing = await connection.execute(
      `SELECT UserID FROM Users WHERE LOWER(Username) = 'admin'`
    );
    const passwordHash = await bcrypt.hash(password, 12);

    if (existing.rows.length) {
      await connection.execute(
        `UPDATE Users SET Email = :email, Password = :password, Role = 'ADMIN'
         WHERE UserID = :userId`,
        { email, password: passwordHash, userId: existing.rows[0][0] }
      );
      console.log('Admin account updated and password reset.');
    } else {
      await connection.execute(
        `INSERT INTO Users (Username, Email, Password, DateJoined, Bio, Location, PopularityScore, Role)
         VALUES ('admin', :email, :password, SYSDATE, NULL, NULL, 0, 'ADMIN')`,
        { email, password: passwordHash }
      );
      console.log('Admin account created.');
    }

    await connection.commit();
    console.log('Log in with username admin and the password you just entered.');
  } finally {
    if (connection) await connection.close();
  }
}

main().catch((error) => {
  console.error('Could not set up the admin account:', error.message);
  process.exitCode = 1;
});
