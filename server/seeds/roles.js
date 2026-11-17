if (process.env.NODE_ENV !== "production") {
    require('dotenv').config();
}

const mongoose = require('mongoose');
const db = require('../app/models');

const Role = db.role;

//const dbUrl = 'mongodb://127.0.0.1:27017/amaken';
const dbUrl = process.env.DB_URL;
const ROLE_NAMES = ['user', 'moderator', 'admin'];

// Creates any missing roles. Existing roles are left untouched, so their
// _id values (which users may reference) never change.
const seedRoles = async () => {
    const operations = ROLE_NAMES.map((name) => ({
        updateOne: {
            filter: { name },
            update: { $setOnInsert: { name } },
            upsert: true,
        },
    }));

    const result = await Role.bulkWrite(operations);

    console.log(`Roles added: ${result.upsertedCount}`);
    console.log(`Roles already present: ${ROLE_NAMES.length - result.upsertedCount}`);
};

const run = async () => {
    try {
        await mongoose.connect(dbUrl);
        console.log(`Connected`);
        await seedRoles();
    } catch (err) {
        console.error('Seeding failed:', err);
        process.exitCode = 1;
    } finally {
        await mongoose.connection.close();
    }
};

run();