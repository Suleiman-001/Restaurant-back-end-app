const Reservation = require('../models/reservation');
const createError = require('http-errors');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_PAGE = 1000;

function toPositiveInt(value, fallback, name) {
    if (value === undefined) return fallback;
    // must be plain string of digits: regects arrays, objects
    if (typeof value !== 'string' || !/^\d+$/.test(value) || Number(value) < 1) {
        throw createError(400, `${name} must be a positive interger`);
    }
    return Number(value);
}

function parseData(value, name) {
    if (value === undefined) return undefined;
    const date = new Date(value);
    if (typeof value !== 'string' || Number.isNaN(date.getTime())) {
        throw createError(400, `${name} must be a valid date`);
    }
    return date;
}

async function paginatedList(baseFilter, query, { withUser = false } = {}) {
    const page = toPositiveInt(query.page, 1, 'page');
    if (page > MAX_PAGE) throw createError(400, `page must be at most ${MAX_PAGE}`);
    const limit = Math.min(toPositiveInt(query.limit, DEFAULT_LIMIT, 'limit'), MAX_LIMIT);

    // The filter is built from validated values onllu, never from req.query directly
    const filter = { ...baseFilter };
    const from = parseData(query.from, 'from');
    const to = parseData(query.to, 'to');
    if (from || to) {
        filter.date = {};
        if (from) filter.date.$gte = from;
        if (to) filter.date.$lt = to;
    }

    let find = Reservation.find(filter)
        .sort({ date: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    if (withUser) find = find.populate('user', 'username email');

    const [data, total] = await Promise.all([find, Reservation.countDocuments(filter)]);
    return { data, page, limit, total, totalPages: Math.ceil(total / limit) };
}

module.exports = {
    paginatedList
};