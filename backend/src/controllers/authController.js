const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const result = await db.query('SELECT * FROM staff WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const staff = result.rows[0];
    const validPassword = await bcrypt.compare(password, staff.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: staff.id, restaurantId: staff.restaurant_id, role: staff.role },
      process.env.JWT_SECRET,
      { expiresIn: '12h' } // shift-length session; staff re-login next shift
    );

    res.json({
      token,
      staff: { id: staff.id, name: staff.name, role: staff.role, restaurantId: staff.restaurant_id },
    });
  } catch (err) {
    console.error('login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
}

async function register(req, res) {
  const { restaurantId, name, email, password, role } = req.body;
  try {
    const hash = await bcrypt.hash(password, 10);
    const result = await db.query(
      `INSERT INTO staff (restaurant_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role`,
      [restaurantId, name, email, hash, role || 'kitchen']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('register error:', err);
    if (err.code === '23505') { // unique_violation
      return res.status(409).json({ error: 'Email already registered' });
    }
    res.status(500).json({ error: 'Registration failed' });
  }
}

module.exports = { login, register };
