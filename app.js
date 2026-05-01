const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const methodOverride = require('method-override');
const expressLayouts = require('express-ejs-layouts');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const cupboardRoutes = require('./routes/cupboards');
const userRoutes = require('./routes/users');
const { loadUsers, saveUsers } = require('./helpers/userStore');

const app = express();
const port = process.env.PORT || 3000;

// Configure multer for file uploads
const upload = multer({ dest: 'uploads/' });

app.set('view engine', 'ejs');
app.set('views', __dirname + '/views');
app.set('layout', 'layout');

app.use(expressLayouts);
app.use(express.static(__dirname + '/public'));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(
  session({
    secret: 'cupboard_secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // keep session for 1 day
    },
  })
);

app.use((req, res, next) => {
  res.locals.currentUser = req.session.user;
  res.locals.isHomePage = false; // default to false
  next();
});

app.get('/', (req, res) => {
  res.locals.isHomePage = true;
  res.render('home');
});

app.get('/login', (req, res) => {
  res.render('login', { error: null });
});

app.get('/register', (req, res) => {
  res.render('register', { error: null });
});

app.post('/register', (req, res) => {
  const { username, password, name } = req.body;
  const users = loadUsers();
  if (users.find(u => u.username === username)) {
    return res.render('register', { error: 'Username already exists' });
  }
  users.push({ username, password, role: 'guest', name: name || username });
  saveUsers(users);
  req.session.user = { username, role: 'guest', name: name || username };
  res.redirect('/cupboards');
});

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const users = loadUsers();
  const user = users.find(u => u.username === username && u.password === password);
  if (user) {
    req.session.user = { username: user.username, role: user.role, name: user.name };
    return res.redirect('/cupboards');
  }
  res.render('login', { error: 'Invalid username or password' });
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

app.use('/cupboards', cupboardRoutes);
app.use('/admin/users', userRoutes);

app.listen(port, () => {
  console.log(`Cupboard Inventory app listening at http://localhost:${port}`);
});
