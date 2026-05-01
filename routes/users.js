const express = require('express');
const router = express.Router();
const { loadUsers, saveUsers } = require('../helpers/userStore');

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
}

function requireSuperAdmin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  if (req.session.user.role !== 'superadmin') {
    return res.status(403).render('error', {
      title: 'Super Admin Required',
      message: 'Super admin access is required to manage user profiles.',
    });
  }
  next();
}

router.use(requireLogin);
router.use(requireSuperAdmin);

router.get('/', (req, res) => {
  const users = loadUsers();
  const guestCount = users.filter((u) => u.role === 'guest').length;
  const adminCount = users.filter((u) => u.role === 'admin').length;
  const superAdminCount = users.filter((u) => u.role === 'superadmin').length;

  res.render('admin/users', {
    users,
    guestCount,
    adminCount,
    superAdminCount,
  });
});

router.get('/new', (req, res) => {
  res.render('admin/newUser', { error: null });
});

router.post('/', (req, res) => {
  const { username, password, name, role } = req.body;
  const users = loadUsers();

  if (!username || !password) {
    return res.render('admin/newUser', { error: 'Username and password are required.' });
  }

  if (users.find((u) => u.username === username)) {
    return res.render('admin/newUser', { error: 'Username already exists.' });
  }

  users.push({
    username,
    password,
    role: role === 'admin' ? 'admin' : 'guest',
    name: name || username,
  });
  saveUsers(users);

  res.redirect('/admin/users');
});

router.get('/:username/edit', (req, res) => {
  const users = loadUsers();
  const user = users.find((u) => u.username === req.params.username);
  if (!user) {
    return res.status(404).render('error', {
      title: 'User Not Found',
      message: 'The requested user does not exist.',
    });
  }
  res.render('admin/editUser', { user, error: null });
});

router.put('/:username', (req, res) => {
  const users = loadUsers();
  const user = users.find((u) => u.username === req.params.username);
  if (!user) {
    return res.status(404).render('error', {
      title: 'User Not Found',
      message: 'The requested user does not exist.',
    });
  }

  const { name, password, role } = req.body;
  const newRole = role === 'admin' ? 'admin' : 'guest';

  if (user.username === req.session.user.username && user.role === 'superadmin' && newRole !== 'superadmin') {
    return res.render('admin/editUser', {
      user,
      error: 'You cannot change your own superadmin role.',
    });
  }

  user.name = name || user.name;
  if (password) {
    user.password = password;
  }
  if (user.role !== 'superadmin') {
    user.role = newRole;
  }

  saveUsers(users);
  res.redirect('/admin/users');
});

router.delete('/:username', (req, res) => {
  const users = loadUsers();
  const user = users.find((u) => u.username === req.params.username);
  if (!user) {
    return res.status(404).render('error', {
      title: 'User Not Found',
      message: 'The requested user does not exist.',
    });
  }
  if (user.username === req.session.user.username) {
    return res.status(400).render('error', {
      title: 'Action Not Allowed',
      message: 'You cannot delete your own superadmin account.',
    });
  }
  const remaining = users.filter((u) => u.username !== req.params.username);
  saveUsers(remaining);
  res.redirect('/admin/users');
});

router.post('/:username/promote', (req, res) => {
  const users = loadUsers();
  const user = users.find((u) => u.username === req.params.username);
  if (!user || user.role !== 'guest') {
    return res.redirect('/admin/users');
  }
  user.role = 'admin';
  saveUsers(users);
  res.redirect('/admin/users');
});

router.post('/:username/demote', (req, res) => {
  const users = loadUsers();
  const user = users.find((u) => u.username === req.params.username);
  if (!user || user.role !== 'admin') {
    return res.redirect('/admin/users');
  }
  user.role = 'guest';
  saveUsers(users);
  res.redirect('/admin/users');
});

module.exports = router;
