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
//const passport = require('passport');
//const LocalStrategy = require('passport-local');
const cors = require('cors');


const reservationRouter = require('./app/routes/reservations.routes');

const db = require('./app/models');
const Role = db.role

const dbUrl = 'mongodb://127.0.0.1:27017/amaken';
console.log(dbUrl)
mongoose.connect(dbUrl)

const dbM = mongoose.connection;
dbM.on('error', console.error.bind(console, 'connection error:'));
dbM.once('open', () => {
  console.log('Database connected');
});

// Connecting to the database(mongodb)
//db.mongoose
//  .connect(`mongodb://${dbConfig.HOST}:${dbConfig.PORT}/${dbConfig.DB}`, {
//    useNewUrlParser: true,
//    useUnifiedTopology: true
//  })
//  .then(() => {
//    console.log("Successfully connect to MongoDB.");
//    initial();
//  })
//  .catch(err => {
//    console.error("Connection error", err);
//    process.exit();
//  });
//
const app = express();

const corsOptions = {
  origin: 'http://localhost:8081'
};

app.use(cors(corsOptions));

// view engine setup
app.engine('ejs', ejsMate);
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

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


// Creating roles(user, moderator, admin)
function initial() {
  // estimatedDocumentCount is a method that returns a fast, approximate count of documents in a collection by reading collection metadata instead of scanning all documents
  Role.estimatedDocumentCount((err, count) => {
    if (!err && count === 0) {
      new Role({
        name: 'user'
      }).save(err => {
        if (err) {
          console.log('error', err);
        }

        console.log('added "user" to roles collection');
      });
      new Role({
        name: 'moderator'
      }).save(err => {
        if (err) {
          console.log('error', err);
        }
        console.log('added "moderator" to roles collection');
      });
      new Role({
        name: 'admin'
      }).save(err => {
        if (err) {
          console.log('error', err);
        }
        console.log('added "admin" to roles collection');
      });
    }
  });
}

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

