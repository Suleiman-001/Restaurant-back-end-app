// Requires roles to be populated with at least 'name'
const toPublicUser = (user) => ({
    _id: user._id,
    username: user.username,
    email: user.email,
    roles: user.roles.map((r) => 'ROLE_' + r.name.toUpperCase()),
});

module.exports = { toPublicUser };