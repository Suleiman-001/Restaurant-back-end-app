const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ReservationSchema = new Schema({
    // Reserva
    name: String,
    date: String,
    // for how many people
    people: Number,
    phoneNumber: Number,
    email: String,
    event: String,
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
});

module.exports = mongoose.model('Reservation', ReservationSchema);