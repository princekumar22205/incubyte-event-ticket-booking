const express = require("express");
const cors = require("cors");
const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Health check route
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Event Ticket Booking API is running",
    });
});

app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);


module.exports = app;