const config = require('../config/auth.config');
const db = require('../models');
const User = db.user;
const Role = db.role;
const RefreshToken = require('../models/refreshToken');
const { REFRESH_TTL_MS, signAccessToken, issueRefreshToken,
    rotateRefreshToken, revokeByToken } = require('../services/token.service');
const createError = require('http-errors');
const wrap = require('../utils/wrap');


const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const REFRESH_COOKIE = 'refreshToken';
const cookieOptions = {
    httpOnly: true,                                    // scripts can't read it
    secure: process.env.NODE_ENV === 'production',     // HTTPS only in production
    sameSite: 'strict',                                // see the note below
    path: '/api/auth',                                 // only sent to /api/auth/*
    maxAge: REFRESH_TTL_MS
};
const { maxAge, ...clearOptions } = cookieOptions;     // clearing needs the same attributes

// One design tradeoff: saying “that email is already in use” tells a stranger whether an email address has an account. This is called account enumeration. For usernames it’s usually accepted, since people need to know a name is taken. For email, stricter apps always reply “check your inbox” and send a message either way. You can leave it for now, but it’s good to know.

//computed once at startup, used to equalize timing
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 12);

function validatePassword(pw) {
    if (typeof pw !== 'string') return 'password is required';
    if (pw.length < 8) return 'password must be at least 8 characters';
    if (Buffer.byteLength(pw, 'utf8') > 72) return 'password is too long (max 72 bytes)';
    return null;
}

exports.signup = wrap(async (req, res) => {
    try {
        const { username, email, password } = req.body; // whitelist: only these fields

        if ([username, email, password].some(v => typeof v !== 'string' || v.length === 0)) {
            return res.status(400).send({ message: 'user, email and password are required' });
        }

        const userRole = await Role.findOne({ name: 'user' });
        if (!userRole) {
            return res.status(500).send({ message: 'Default role is not configured' });
        }
        const pwError = validatePassword(password);
        if (pwError) {
            return res.status(400).send({ message: 'Validation failed', error: { password } });
        }

        const user = new User({
            username,
            email,
            password: await bcrypt.hash(password, 12),
            roles: [userRole._id]
        });

        await user.save();
        res.status(201).send({ message: 'User was registered successfully!' });
    } catch (err) {
        if (err.code === 11000) {
            const field = Object.keys(err.keyPattern)[0]; // 'username' or 'email'
            return res.status(409).send({ message: `That ${field} is already in use` });
        }
        if (err.name === 'ValidationError') {
            const errors = Object.fromEntries(
                Object.entries(err.errors).map(([f, e]) => [f, e.message])
            );
            return res.status(400).send({ message: 'Validation failed', errors });
        }
        console.error(err);
        res.status(500).send({ message: 'Server error' });

    }
});

exports.signin = wrap(async (req, res) => {
    try {
        const { username, password } = req.body;

        if (typeof username !== 'string' || typeof password !== 'string') {
            return res.status(400).send({ message: 'usernaem and password are required' });
        }
        const user = await User.findOne({
            username: username.trim().toLowerCase()
        })
            .select('+password')
            .populate('roles', '-__v');

        const hash = user ? user.password : DUMMY_HASH;
        const passwordIsValid = await bcrypt.compare(password, hash)

        if (!user || !passwordIsValid) {
            return res.status(401).send({
                accessToken: null,
                message: 'Invalid Username or Password!'
            });
        }

        const accessToken = signAccessToken(user);
        const { token } = await issueRefreshToken(user.id, { userAgent: req.get('user-agent') });
        res.cookie(REFRESH_COOKIE, token, cookieOptions);

        const authorities = user.roles.map(role => 'ROLE_' + role.name.toUpperCase());
        res.status(200).json({
            _id: user._id, username: user.username, email: user.email,
            roles: authorities, accessToken      // note: no refresh token in the body
        });
    } catch (err) {
        res.status(500).send({ message: err.message });
    }
});

exports.refresh = wrap(async (req, res) => {
    const token = req.cookies[REFRESH_COOKIE];
    if (typeof token !== 'string' || !token) throw createError(401, 'No refresh token');

    const { userId, token: newToken } = await rotateRefreshToken(token);

    const user = await User.findById(userId);
    if (!user) throw createError(401, 'User no longer exists');

    res.cookie(REFRESH_COOKIE, newToken, cookieOptions);
    res.json({ accessToken: signAccessToken(user) });
});

exports.logout = wrap(async (req, res) => {
    const token = req.cookies[REFRESH_COOKIE];
    if (typeof token === 'string' && token) await revokeByToken(token);

    res.clearCookie(REFRESH_COOKIE, clearOptions);
    res.status(204).end();
});

exports.logoutAll = wrap(async (req, res) => {
    await RefreshToken.updateMany(
        { user: req.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
    );
    await User.updateOne({ _id: req.userId }, { $inc: { tokenVersion: 1 } });

    res.clearCookie(REFRESH_COOKIE, clearOptions);
    res.status(204).end();
})

exports.me = wrap(async (req, res) => {
    const user = await User.findById(req.userId).populate('roles', 'name');
    if (!user) throw createError(401, 'User no longer exists');

    res.json({
        _id: user._id,
        username: user.username,
        email: user.email,
        roles: user.roles.map(role => 'ROLE_' + role.name.toUpperCase())
    });
});