const User = require('../models/user');

// The ONLY place the reservations side reads user data.
// Today: a direct query. After the split: one HTTP call to the auth service, with the same contract.
// Returns Map<userId as string, { _id, username, email }> for the ids that exist.
async function lookupUsers(ids) {
    const unique = [...new Set(ids.map(String))];
    if (unique.length === 0) return new Map();

    const users = await User.find({ _id: { $in: unique } }, 'username email').lean();
    return new Map(users.map(u => [String(u._id), { _id: u._id, username: u.username, email: u.email }]));
}

// Reservations-side logic: replace each reservation's user id with the user's public info.
// null = the user no longer exists, the same contract the frontend already handles.
async function attachUsers(reservations) {
    const users = await lookupUsers(reservations.map(r => r.user));
    return reservations.map(r => ({ ...r, user: users.get(String(r.user)) ?? null }));
}

module.exports = { lookupUsers, attachUsers };
