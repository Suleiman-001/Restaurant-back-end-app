const createError = require('http-errors');
const { TIMEZONE } = require("../config/booking.config");
const { combineDateTime } = require("../utils/datetime");
const { assertOnSlotGrid, takeSeats, releaseSeats } = require("./availability.service");



async function applyEdit(reservation, body) {
    const contactData = pickContactFlields(body);
    const changingSlot = body.date !== undefined || body.time !== undefined || body.people !== undefined;

    if (!changingSlot) {
        if (Object.keys(contactData).length === 0) {
            throw createError(400, 'No valid fields to update');
        }
        Object.assign(reservation, contactData);
        await reservation.save();
        return;
    }

    if (body.date === undefined || body.time === undefined || body.people === undefined) {
        throw createError(400, 'Changing the slot requiers date, time and people together');
    }

    const oldDate = reservation.date;
    const oldPeople = reservation.people;
    const newDate = combineDateTime(body.date, body.time, TIMEZONE);

    Object.assign(reservation, contactData);
    reservation.date = newDate;
    reservation.people = body.people;

    await reservation.validate();      // schema rules first: nothing booked yet if this fails
    assertOnSlotGrid(newDate);

    await takeSeats(newDate, body.people); // claim the New slot before saving anything

    try {
        await reservation.save();
    } catch (err) {
        await releaseSeats(newDate, body.people); // give the new seates back; old slot untouched
        throw err;
    }

    // Only release the old seats once the move actually succeeded. If this call fails,
    // the old slot stays slightly over-counted rather than the reservation being lost
    // or double-booked — log it so it can be reconciled by hand.
    await releaseSeats(oldDate, oldPeople).catch(err => console.error('Failed to release old seats after moving a reservation:', err));
}

module.exports = { applyEdit };