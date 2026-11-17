const User = require('../models/user');
const Role = require('../models/role');


module.exports.setRole = async (req, res) => {
    try {
        const { roles } = req.body

        if (!Array.isArray(roles) || roles.length === 0) {
            return res.status(400).json({ message: 'You must choose a role' })
        }
        const foundRoles = await Role.find({ name: { $in: roles } });
        if (foundRoles.length !== roles.length) {
            return res.status(400).json({ message: 'One or more roles do not exist' });
        }


        const userToUpdate = await User.findByIdAndUpdate(
            req.params.id,
            { $set: { roles: foundRoles } },
            { new: true }
        ).select('-password').populate('roles', 'name')

        if (!userToUpdate) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json(userToUpdate);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};
