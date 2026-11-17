const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const UserSchema = new Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,
        minlength: 3,
        maxlength: 30,
        match: /^[a-z0-9_.-]+$/
    },
    //The downside of lowercasing is that people can’t keep their capitalization in the stored username. For a reservations app that’s fine.
    email: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,
        match: /^\S+@\S+\.\S+$/
    },
    password: {
        type: String,
        required: true,
        select: false
    },
    roles: [
        {
            type: Schema.Types.ObjectId,
            ref: "Role"
        }
    ],
    tokenVersion: { type: Number, default: 0 },
    //reservations: [
    //    {
    //        type: Schema.Types.ObjectId,
    //        ref: "Reservation"
    //    }
    //]
});

module.exports = mongoose.model('User', UserSchema);