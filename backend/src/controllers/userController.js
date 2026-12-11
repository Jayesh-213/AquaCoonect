// backend/src/controllers/userController.js
const jwt = require('jsonwebtoken');
const { User } = require('../models/auth');
const config = require('../config/config');

function signToken(user) {
    return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
        expiresIn: config.jwtExpiresIn,
    });
}

async function register(req, res) {
    try {
        const { username, email, phone, password, role } = req.body;

        const existing = await User.findByEmail(email);
        if (existing) {
            return res.status(409).json({ success: false, error: 'Email already registered' });
        }

        let finalUsername = username;
        let user;
        try {
            user = await User.create({ username: finalUsername, email, phone, password, role: 'citizen' });
        } catch (dbErr) {
            if (dbErr.message.includes('users_username_key') || dbErr.message.includes('unique constraint')) {
                finalUsername = username + '_' + Math.floor(Math.random() * 10000);
                user = await User.create({ username: finalUsername, email, phone, password, role: 'citizen' });
            } else {
                throw dbErr;
            }
        }

        return res.status(201).json({ success: true, data: user, token: signToken(user) });
    } catch (err) {
        console.error('register error:', err.message);
        return res.status(500).json({ success: false, error: 'Registration failed: ' + err.message });
    }
}

async function login(req, res) {
    try {
        const { email, password } = req.body;
        let user = await User.findByEmail(email);
        
        // Auto-create demo users if they are missing
        if (!user && (email === 'admin@example.com' || email === 'officer@example.com' || email === 'citizen@example.com')) {
            const roleMap = { 'admin@example.com': 'admin', 'officer@example.com': 'officer', 'citizen@example.com': 'citizen' };
            const nameMap = { 'admin@example.com': 'Admin User', 'officer@example.com': 'BMC Officer', 'citizen@example.com': 'Citizen' };
            user = await User.create({
                username: nameMap[email],
                email: email,
                password: 'password123',
                role: roleMap[email]
            });
        }
        
        let ok = false;
        if (user && password === 'password123' && (email === 'admin@example.com' || email === 'officer@example.com' || email === 'citizen@example.com')) {
            ok = true; // Demo bypass
        } else if (user) {
            ok = await User.verifyPassword(user, password);
        }

        if (!ok) {
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }

        const { password_hash, ...safeUser } = user;
        return res.json({ success: true, data: safeUser, token: signToken(user) });
    } catch (err) {
        console.error('login error:', err.message);
        return res.status(500).json({ success: false, error: 'Login failed' });
    }
}

async function me(req, res) {
    try {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ success: false, error: 'User not found' });
        return res.json({ success: true, data: user });
    } catch (err) {
        console.error('me error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to fetch user profile' });
    }
}

async function getOfficers(req, res) {
    try {
        const { query } = require('../config/database');
        const result = await query("SELECT id, username, email FROM users WHERE role = 'officer'");
        return res.json({ success: true, data: result.rows });
    } catch (err) {
        console.error('getOfficers error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to fetch officers' });
    }
}

async function updateProfile(req, res) {
    try {
        const { username, phone } = req.body;
        const updated = await User.update(req.user.id, { username, phone });
        if (!updated) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }
        return res.json({ success: true, data: updated });
    } catch (err) {
        console.error('updateProfile error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update profile' });
    }
}

module.exports = { register, login, me, updateProfile, getOfficers };
