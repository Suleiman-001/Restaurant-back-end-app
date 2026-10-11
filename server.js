// If we're not in a production environment, load environment variables from a .env file
if (process.env.NODE_ENV !== "production") {
  require('dotenv').config();
}

const createError = require('http-errors');
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const ejsMate = require('ejs-mate');
const mongoose = require('mongoose');
const session = require('express-session');
const helmet = require('helmet');
//const passport = require('passport');
//const LocalStrategy = require('passport-local');
const cors = require('cors');
const apicache = require('apicache');
const rateLimit = require('express-rate-limit');

const reservationRouter = require('./app/routes/reservations.routes');

const db = require('./app/models');
const Role = db.role

const dbUrl = 'mongodb://127.0.0.1:27017/amaken';
//const dbUrl = process.env.DB_URL;
mongoose.connect(dbUrl)

const dbM = mongoose.connection;
dbM.on('error', console.error.bind(console, 'connection error:'));
dbM.once('open', () => {
  console.log('Database connected');
});

const app = express();
const cache = apicache.middleware;

const corsOptions = {
  origin: process.env.ALLOWED_ORIGIN.split(','),
  allowedHeaders: ['x-access-token', 'Origin', 'Content-Type', 'Accept', 'Authorization']
};

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 15,
})

app.use(cors(corsOptions));
app.use(limiter);
app.use(cache('5 minutes'));

// view engine setup
app.engine('ejs', ejsMate);
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use(helmet());

// Set the session secret from an environment variable, or fall back to a default (insecure) value
const secret = process.env.SECRET || 'thisshouldbeabettersecret!';

// Settings object for the session ID cookie
const sessionConfig = {
  name: 'blah',
  secret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: true,
    expires: Date.now() + 1000 * 60 * 60 * 24 * 7,
    maxAge: 1000 * 60 * 60 * 24 * 7,
  }
};

app.use(session(sessionConfig));

//app.use(passport.initialize());
//app.use(passport.session());
//
//// use static authenticate method of model in LocalStrategy
//passport.use(new LocalStrategy(User.authenticate()));
//
//// use static serialize and deserialize of model for passport session support
//passport.serializeUser(User.serializeUser());
//passport.deserializeUser(User.deserializeUser());


// routes
require('./app/routes/auth.routes')(app);
require('./app/routes/user.routes')(app);
app.use('/api', reservationRouter);
//app.use('/api', usersRouter);

app.get('/', (req, res) => {
  res.render('home');
});


// catch 404 and forward to error handler
app.use(function (req, res, next) {
  next(createError(404));
});

// error handler
app.use(function (err, req, res, next) {
  // set locals, only providing error in development
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};

  // render the error page
  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;

