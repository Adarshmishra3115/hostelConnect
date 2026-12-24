const readline = require('readline');
const bcrypt = require('bcrypt');
const appConfig = require('../config/appConfig');
const { sequelize, User } = require('../models');

function ask(rl, prompt) {
  return new Promise((resolve) => rl.question(prompt, (ans) => resolve(ans.trim())));
}

async function main() {
  await sequelize.authenticate();

  const existingAdmin = await User.findOne({ where: { role: 'admin' } });
  if (existingAdmin && process.env.FORCE_CREATE_ADMIN !== 'true') {
    console.log(`An admin account already exists (${existingAdmin.username}). Aborting.`);
    console.log('Set FORCE_CREATE_ADMIN=true to create an additional admin account.');
    await sequelize.close();
    return;
  }

  let fullName = process.env.ADMIN_FULL_NAME;
  let username = process.env.ADMIN_USERNAME;
  let password = process.env.ADMIN_PASSWORD;
  let hostelBlock = process.env.ADMIN_HOSTEL_BLOCK || 'Admin';
  let roomNumber = process.env.ADMIN_ROOM_NUMBER || '001';

  if (!fullName || !username || !password) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    fullName = fullName || (await ask(rl, 'Admin full name: '));
    username = username || (await ask(rl, 'Admin username: '));
    password = password || (await ask(rl, 'Admin password (min 8 chars): '));
    hostelBlock = (await ask(rl, `Hostel block [${hostelBlock}]: `)) || hostelBlock;
    roomNumber = (await ask(rl, `Room number [${roomNumber}]: `)) || roomNumber;
    rl.close();
  }

  if (!fullName || !username || !password || password.length < 8) {
    console.error('Error: full name, username, and a password of at least 8 characters are required.');
    await sequelize.close();
    process.exit(1);
  }

  const normalizedUsername = username.toLowerCase();
  const taken = await User.findOne({ where: { username: normalizedUsername } });
  if (taken) {
    console.error(`Error: username "${normalizedUsername}" is already taken.`);
    await sequelize.close();
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, appConfig.bcryptRounds);
  const admin = await User.create({
    full_name: fullName,
    username: normalizedUsername,
    password_hash: passwordHash,
    hostel_block: hostelBlock,
    room_number: roomNumber,
    role: 'admin',
    account_status: 'active',
  });

  console.log(`Admin created: ${admin.username} (id=${admin.id})`);
  await sequelize.close();
}

main().catch(async (err) => {
  console.error('Failed to create admin:', err.message);
  try {
    await sequelize.close();
  } catch {}
  process.exit(1);
});
