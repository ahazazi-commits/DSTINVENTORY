const fs = require('fs');
const path = require('path');

const usersPath = path.join(__dirname, '..', 'users.json');

function loadUsers() {
  try {
    const data = fs.readFileSync(usersPath, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error loading users:', err);
    return [];
  }
}

function saveUsers(users) {
  try {
    fs.writeFileSync(usersPath, JSON.stringify(users, null, 2));
  } catch (err) {
    console.error('Error saving users:', err);
  }
}

module.exports = {
  loadUsers,
  saveUsers,
};
