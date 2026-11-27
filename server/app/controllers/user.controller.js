const createError = require('http-errors');
const User = require('../models/user');
const wrap = require('../utils/wrap');
const { parsePagination } = require('../utils/pagination');
const { toPublicUser } = require('../utils/publicUser');

// Escape every regex metacharacter so user input is matched LITERALLY
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.listUsers = wrap(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query);

    const filter = {};
    const { q } = req.query;
    if (q !== undefined) {
        if (typeof q !== 'string' || q.length > 50) {
            throw createError(400, 'q must be a string of at most 50 characters');
        }

        // Stored lowercase → lowercase the term: case-insensitive results while
        // keeping an anchored, case-sensitive prefix regex that can use the index.
        const term = q.trim().toLowerCase();
        if (term) {
            const prefix = new RegExp('^' + escapeRegex(term));
            filter.$or = [{ username: prefix }, { email: prefix }];
        }
    }

    const [users, total] = await Promise.all([
        User.find(filter).sort({ username: 1 }).skip(skip).limit(limit).populate('roles', 'name'),
        User.countDocuments(filter),
    ]);

    res.json({
        data: users.map(toPublicUser),
        page, limit, total,
        totalPages: Math.ceil(total / limit),
    });
});