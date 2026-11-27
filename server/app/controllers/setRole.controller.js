const mongoose = require('mongoose');
const createError = require('http-errors');
const User = require('../models/user');
const Role = require('../models/role');
const wrap = require('../utils/wrap');
const { toPublicUser } = require('../utils/publicUser');

const ASSIGNABLE = ['user', 'moderator', 'admin'];

exports.setRole = wrap(async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) throw createError(400, 'Invalid user id');

    const { roles } = req.body;
    if (!Array.isArray(roles) || roles.some((r) => typeof r !== 'string' || !ASSIGNABLE.includes(r))) {
        throw createError(400, `roles must be an array containing only: ${ASSIGNABLE.join(', ')}`);
    }

    const wanted = [...new Set(['user', ...roles])];

    const target = await User.findById(id).populate('roles', 'name');
    if (!target) throw createError(404, 'User not found');

    const isAdminNow = target.roles.some((r) => r.name === 'admin');
    if (isAdminNow && !wanted.includes('admin')) {
        const adminRole = await Role.findOne({ name: 'admin' });
        const adminCount = await User.countDocuments({ roles: adminRole._id });
        if (adminCount <= 1) throw createError(409, 'Cannot remove the last admin');
    }

    const roleDocs = await Role.find({ name: { $in: wanted } });
    if (roleDocs.length !== wanted.length) {
        throw createError(500, `Roles not seeded: expected ${wanted.join(', ')}`);
    }

    target.roles = roleDocs.map((r) => r._id);
    await target.save();
    await target.populate('roles', 'name');
    res.json(toPublicUser(target));
})

//module.exports.setRole = async (req, res) => {
//    try {
//        const { roles } = req.body
//
//        if (!Array.isArray(roles) || roles.length === 0) {
//            return res.status(400).json({ message: 'You must choose a role' })
//        }
//        const foundRoles = await Role.find({ name: { $in: roles } });
//        if (foundRoles.length !== roles.length) {
//            return res.status(400).json({ message: 'One or more roles do not exist' });
//        }
//
//
//        const userToUpdate = await User.findByIdAndUpdate(
//            req.params.id,
//            { $set: { roles: foundRoles } },
//            { new: true }
//        ).select('-password').populate('roles', 'name')
//
//        if (!userToUpdate) {
//            return res.status(404).json({ message: 'User not found' });
//        }
//
//        res.json(userToUpdate);
//    } catch (err) {
//        res.status(500).json({ message: err.message });
//    }
//};
