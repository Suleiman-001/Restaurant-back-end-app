const createError = require('http-errors');
const Slot = require('../models/slot');
const { CAPACITY, SLOT_MINUTES } = require('../config/booking.config');

const SLOT_MS = SLOT_MINUTES * 60 * 1000;

// Reject times that don't start on a slot boundary, instaed of silently rounding them
function assertOnSlotGrid(date) {
    if (date.getTime() % SLOT_MS !== 0) {
        throw createError(400, `Reseravtions must start on a ${SLOT_MINUTES}-minute mark`);
    }
}

async function takeSeats(start, people) {
    if (people > CAPACITY) throw createError(409, 'Party too large for online booking');

    // Step 1: make sure the slot document exists.
    try {
        await Slot.updateOne({ start }, { $setOnInsert: { booked: 0 } }, { upsert: true });
    } catch (err) {
        if (err.code !== 11000) throw err;
    }

    // Step 2: the atomic part: "if enough seats remain, take them" as one operation.
    //if the condition fails, nothing matches and we get null back.
    const slot = await Slot.findOneAndUpdate(
        { start, booked: { $lte: CAPACITY - people } },
        { $inc: { booked: people } },
        { new: true }
    );
    if (!slot) throw createError(409, 'Not enough availability at that time');
}

async function releaseSeats(start, people) {
    await Slot.updateOne({ start }, { $inc: { booked: -people } });
}
module.exports = { assertOnSlotGrid, takeSeats, releaseSeats };