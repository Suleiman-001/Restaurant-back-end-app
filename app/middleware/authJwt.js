const jwt = require('jsonwebtoken');
const config = require('../config/auth.config');
const db = require('../models');
const User = db.user;
const Role = db.role;

const verifyToken = (req, res, next) => {
    const token = req.headers['x-access-token'];

    if (!token) {
        return res.status(403).send({ message: 'No token provided!' });
    }

    jwt.verify(token, config.secret, (err, decoded) => {
        if (err) {
            return res.status(401).send({
                message: 'Unauthorized!'
            });
        }
        req.userId = decoded.id;
        next();
    });
};

const isAdmin = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId);

        if (!user) {
            return res.status(404).send({ message: 'User not found!' });
        }

        const roles = await Role.find({
            _id: { $in: user.roles }
        });

        for (let i = 0; i < roles.length; i++) {
            if (roles[i].name === 'admin') {
                return next();
            }
        }

        return res.status(403).send({ message: 'Require Admin role!' });
    } catch (err) {
        return res.status(500).send({ message: err.message });
    }
};

const isModerator = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId);

        if (!user) {
            return res.status(404).send({ message: 'User not found!' });
        }

        const roles = await Role.find({
            _id: { $in: user.roles }
        });

        for (let i = 0; i < roles.length; i++) {
            if (roles[i].name === 'moderator') {
                return next();
            }
        }

        return res.status(403).send({ message: 'Require Moderator role!' });
    } catch (err) {
        return res.status(500).send({ message: err.message });
    }
};

const isModOrAdmin = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId);

        if (!user) {
            return res.status(404).send({ message: 'User not found!' });
        }

        const roles = await Role.find({
            _id: { $in: user.roles }
        });

        for (let i = 0; i < roles.length; i++) {
            if (roles[i].name === 'moderator' || roles[i].name === 'admin') {
                return next();
            }
        }

        return res.status(403).send({ message: 'You are not allowed!' });
    } catch (err) {
        return res.status(500).send({ message: err.message });
    }
}

const authJwt = {
    verifyToken,
    isAdmin,
    isModerator,
    isModOrAdmin
};

module.exports = authJwt;