const mongoose = require('mongoose');
require('dotenv').config();

const dbUrl = process.env.DB_URL || 'mongodb://127.0.0.1:27017/classroom';

const connectToMongo = () => {
    mongoose.set("strictQuery", false);

    mongoose.connect(dbUrl, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
    })
    .then(() => {
        console.log("DATABASE CONNECTED");
    })
    .catch(err => {
        console.error("OH NO ERROR!!!!");
        console.error(err);
        process.exit(1); // stop server if DB fails
    });
}

module.exports = connectToMongo;