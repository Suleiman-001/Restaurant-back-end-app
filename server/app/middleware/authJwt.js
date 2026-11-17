const jwt = require('jsonwebtoken');
const createError = require('http-errors');
const config = require('../config/auth.config');
const db = require('../models');
const User = db.user;

// Authentication: who is this, and do they still exist?
const verifyToken = async (req, res, next) => {
    try {
        const token = req.headers['x-access-token'];
        if (!token) throw createError(401, 'No token provided');

        let decoded;
        try {
            decoded = jwt.verify(token, config.secret, { algorithms: ['HS256'] });
        } catch (err) {
            throw createError(401, err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token');
        }

        // One query: the user and their role names (password is excluded by select: false)
        const user = await User.findById(decoded.id).populate('roles', 'name');
        if (!user) throw createError(401, 'User no longer exists');

        if (decoded.tv !== user.tokenVersion) {
            throw createError(401, 'Session expired, please log in again');
        }


        req.userId = user.id;
        req.roles = user.roles.map(role => role.name);
        next();
    } catch (err) {
        next(err);
    }
};

// Authorization: reads only what verifyToken already put on the request
const hasRole = (...allowed) => (req, res, next) => {
    if (!req.roles) return next(createError(401, 'Authentication required')); // fail closed
    if (req.roles.some(role => allowed.includes(role))) return next();
    next(createError(403, 'You are not allowed to do this'));
};

module.exports = {
    verifyToken,
    isAdmin: hasRole('admin'),
    isModerator: hasRole('moderator'),
    isModOrAdmin: hasRole('moderator', 'admin')
};