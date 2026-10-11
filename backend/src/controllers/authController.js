const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

async function login(req, res) {
  const rawEmail = req.body?.email;
  const password = req.body?.password;

  if (!rawEmail || !password) {
    return res.status(400).json({
      error: 'Email and password are required',
    });
  }

  const email = String(rawEmail).trim().toLowerCase();

  try {
    const result = await db.query(
      'SELECT * FROM staff WHERE LOWER(email) = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        error: 'Invalid email or password',
      });
    }

    const staff = result.rows[0];
    const validPassword = await bcrypt.compare(
      String(password),
      staff.password_hash
    );

    if (!validPassword) {
      return res.status(401).json({
        error: 'Invalid email or password',
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error('login error: JWT_SECRET is not configured');
      return res.status(500).json({
        error: 'Server authentication is not configured',
      });
    }

    const token = jwt.sign(
      {
        id: staff.id,
        restaurantId: staff.restaurant_id,
        role: staff.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );

    return res.json({
      token,
      staff: {
        id: staff.id,
        name: staff.name,
        role: staff.role,
        restaurantId: staff.restaurant_id,
      },
    });
  } catch (err) {
    console.error('login error:', {
      code: err.code,
      message: err.message,
    });

    if (err.code === '42P01') {
      return res.status(500).json({
        error: 'Staff database table is not available',
      });
    }

    return res.status(500).json({
      error: 'Login failed because the backend could not complete the authentication request',
    });
  }
}

async function register(req, res) {
  const { name, email, password, role } = req.body;
  const restaurantId = Number(req.staff?.restaurantId);

  if (!Number.isInteger(restaurantId)) {
    return res.status(403).json({ error: 'Invalid admin restaurant session' });
  }

  const allowedRoles = ['admin', 'kitchen', 'waiter'];
  const staffRole = role || 'kitchen';

  if (!allowedRoles.includes(staffRole)) {
    return res.status(400).json({ error: 'Invalid staff role' });
  }

  if (!name || !email || !password) {
    return res.status(400).json({
      error: 'Name, email and password are required',
    });
  }

  if (String(password).length < 6) {
    return res.status(400).json({
      error: 'Password must be at least 6 characters',
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedName = String(name).trim();

  if (!normalizedName || !normalizedEmail) {
    return res.status(400).json({
      error: 'Name and email cannot be empty',
    });
  }

  try {
    const hash = await bcrypt.hash(password, 10);

    const result = await db.query(
      `INSERT INTO staff
        (restaurant_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role`,
      [restaurantId, normalizedName, normalizedEmail, hash, staffRole]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('register error:', err);

    if (err.code === '23505') {
      return res.status(409).json({
        error: 'Email already registered',
      });
    }

    res.status(500).json({
      error: 'Registration failed',
    });
  }
}

async function setupInitialAdmin(req, res) {
  const { restaurantName, address, name, email, password, registrationSecret } = req.body;

  if (
    !process.env.STAFF_REGISTRATION_SECRET ||
    registrationSecret !== process.env.STAFF_REGISTRATION_SECRET
  ) {
    return res.status(403).json({
      error: 'The registration secret is invalid',
    });
  }

  if (!restaurantName || !name || !email || !password) {
    return res.status(400).json({
      error: 'Restaurant name, admin name, email and password are required',
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      error: 'Password must be at least 6 characters',
    });
  }

  let client;

  try {
    client = await db.getClient();
    await client.query('BEGIN');

    // Serialize initial setup attempts across concurrent requests.
    // The lock is released automatically when this transaction ends.
    await client.query('SELECT pg_advisory_xact_lock($1)', [741852963]);

    const existingStaff = await client.query(
      'SELECT id FROM staff LIMIT 1'
    );

    if (existingStaff.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: 'Initial admin setup is already completed. Please use the Admin Login page.',
      });
    }

    const restaurantResult = await client.query(
      `INSERT INTO restaurants (name, address)
       VALUES ($1, $2)
       RETURNING id, name, address`,
      [restaurantName.trim(), address?.trim() || null]
    );

    const restaurant = restaurantResult.rows[0];
    const hash = await bcrypt.hash(password, 10);

    const staffResult = await client.query(
      `INSERT INTO staff
        (restaurant_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'admin')
       RETURNING id, name, email, role, restaurant_id`,
      [restaurant.id, name.trim(), email.trim().toLowerCase(), hash]
    );

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Initial admin account created successfully',
      restaurant,
      admin: staffResult.rows[0],
    });
  } catch (err) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('initial admin rollback error:', rollbackError);
      }
    }

    console.error('initial admin setup error:', {
      code: err.code,
      message: err.message,
      detail: err.detail,
    });

    if (err.code === '23505') {
      return res.status(409).json({
        error: 'This email is already registered',
      });
    }

    if (err.code === '42P01') {
      return res.status(500).json({
        error: 'Database schema is not initialized. Please run backend/src/config/schema.sql on the Render PostgreSQL database.',
      });
    }

    if (err.code === '3D000' || err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
      return res.status(503).json({
        error: 'Backend cannot connect to the PostgreSQL database. Check the Render DATABASE_URL.',
      });
    }

    if (err.code === '42703' || err.code === '42804' || err.code === '22P02') {
      return res.status(500).json({
        error: 'Database schema does not match the application. Please update the Render PostgreSQL schema.',
      });
    }

    res.status(500).json({
      error: 'Initial admin setup failed because of a database error. Please check the backend database configuration.',
    });
  } finally {
    if (client) {
      client.release();
    }
  }
}

module.exports = { login, register, setupInitialAdmin };