const { isAdmin } = require('../middleware/authJwt');
const Reservation = require('../models/reservation');
const User = require('../models/user');

module.exports.index = async (req, res) => {
    try {
        const user = await User.findById(req.userId).populate('reservations');
        res.json(user.reservations);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }

};

module.exports.indexAdmin = async (req, res) => {
    try {
        const reservations = await Reservation.find({}).populate('user')
        res.json(reservations);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
}

module.exports.newReservation = async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        const reservation = new Reservation({ ...req.body, user: req.userId });
        user.reservations.push(reservation);
        await reservation.save();
        await user.save();
        res.json(reservation);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

module.exports.editReservation = async (req, res) => {
    try {
        const reservationId = req.params.reservationId;

        const reservation = await Reservation.findById(reservationId);

        if (!reservation) {
            return res.status(404).json({ message: 'Reservation not found' });
        }


        if (!reservation.user.equals(req.userId)) {
            return res.status(403).json({ message: 'You are not allowed to change other reservations!' });
        }

        const updated = await Reservation.findByIdAndUpdate(
            reservationId,
            { ...req.body },
            { new: true, runValidators: true } // return the updated doc, enforce schema rules
        );

        res.json(updated);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};
module.exports.editReservationAdmin = async (req, res) => {
    try {
        const reservationId = req.params.reservationId;

        const reservation = await Reservation.findById(reservationId);

        if (!reservation) {
            return res.status(404).json({ message: 'Reservation not found' });
        }
        const updated = await Reservation.findByIdAndUpdate(
            reservationId,
            { ...req.body },
            { new: true, runValidators: true } // return the updated doc, enforce schema rules
        );

        res.json(updated);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }

}

module.exports.deleteResevation = async (req, res) => {
    try {
        const id = req.userId;
        const reservationId = req.params.reservationId
        await User.findByIdAndUpdate(id, { $pull: { reservations: reservationId } }, { new: true, runValidators: true });
        await Reservation.findByIdAndDelete(reservationId);
        res.send('reservation deleted succsefuly');
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
}

module.exports.deleteResevationAdmin = async (req, res) => {
    try {
        const reservationId = req.params.reservationId;
        // The reservation to delete
        const resToDel = await Reservation.findById(reservationId);
        // Remove the reference from the owning user's array (if the field exists)
        if (resToDel.user) {
            await User.findByIdAndUpdate(resToDel.user, {
                $pull: { reservations: reservationId }
            }, { new: true, runValidators: true });
        }

        await Reservation.findByIdAndDelete(reservationId);

        res.json({ message: 'Reservation deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
}




