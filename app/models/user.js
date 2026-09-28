const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const UserSchema = new Schema({
    username: String,
    email: String,
    password: String,
    roles: [
        {
            type: Schema.Types.ObjectId,
            ref: "Role"
        }
    ],
    reservations: [
        {
            type: Schema.Types.ObjectId,
            ref: "Reservation"
        }
    ]
});

module.exports = mongoose.model('User', UserSchema);