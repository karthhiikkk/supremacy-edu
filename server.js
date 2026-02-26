// 1. DNS FIXES (Must be at the very top for Windows stability)
require('node:dns/promises').setServers(['1.1.1.1', '8.8.8.8']);
const dns = require('node:dns');
dns.setDefaultResultOrder('ipv4first');

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Import the User model from your models folder
const User = require('./models/User');

const app = express();

// 2. MIDDLEWARE
app.use(express.json()); // Allows the server to read JSON data from your HTML forms
app.use(cors({
    origin: ['http://127.0.0.1:5500', 'http://localhost:5500'], // Matches your Live Server address
    credentials: true
}));

// 3. ENVIRONMENT VARIABLES
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET || 'supremacy_secret_key_2026';

// --- AUTHENTICATION ROUTES --- //

// Register Route
app.post('/auth/register', async (req, res) => {
    try {
        const { fullName, phone, email, password, referralCode } = req.body;

        // Check if user already exists by Email OR Phone
        const existingUser = await User.findOne({ $or: [{ email }, { phone }] });
        if (existingUser) {
            return res.status(400).json({ success: false, message: 'Email or Phone already registered' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create user
        const newUser = new User({
            fullName,
            phone,
            email,
            password: hashedPassword,
            referralCode
        });

        await newUser.save();

        // Generate Token
        const token = jwt.sign({ id: newUser._id }, JWT_SECRET, { expiresIn: '7d' });

        res.status(201).json({
            success: true,
            token,
            user: {
                id: newUser._id,
                fullName: newUser.fullName,
                email: newUser.email,
                phone: newUser.phone
            }
        });
    } catch (error) {
        console.error('Signup Error:', error);
        res.status(500).json({ success: false, message: 'Server error during registration' });
    }
});

// Login Route
app.post('/auth/login', async (req, res) => {
    try {
        const { phone, password } = req.body;

        // Find user by Phone
        const user = await User.findOne({ phone });
        if (!user) {
            return res.status(400).json({ success: false, message: 'Account not found' });
        }

        // Compare Password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'Incorrect password' });
        }

        // Generate Token
        const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });

        res.json({
            success: true,
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                phone: user.phone
            }
        });
    } catch (error) {
        console.error('Login Error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// --- SERVER STARTUP --- //
mongoose.connect(MONGO_URI)
    .then(() => {
        console.log('✅ Connected to MongoDB');
        app.listen(PORT, () => {
            console.log(`🚀 Server running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error('❌ MongoDB Connection Error:', err);
    });