const { v4: uuidv4 } = require('uuid');
const QRCode = require('qrcode');
const db = require('../config/db');

/**
 * Create a table and generate its QR code.
 */
async function createTable(req, res) {
  const { tableNumber } = req.body;
  const restaurantId = Number(req.staff.restaurantId);

  const qrToken = uuidv4();

  try {
    const result = await db.query(
      `
      INSERT INTO tables
        (restaurant_id, table_number, qr_token)
      VALUES
        ($1, $2, $3)
      RETURNING *
      `,
      [restaurantId, tableNumber, qrToken]
    );

    const table = result.rows[0];

    const orderingUrl =
      `${process.env.FRONTEND_CUSTOMER_URL}/order/${qrToken}`;

    const qrDataUrl =
      await QRCode.toDataURL(orderingUrl);

    res.status(201).json({
      ...table,
      orderingUrl,
      qrDataUrl,
    });

  } catch (err) {
    console.error('createTable error:', err);

    if (err.code === '23505') {
      return res.status(409).json({
        error:
          'Table number already exists for this restaurant',
      });
    }

    res.status(500).json({
      error: 'Failed to create table',
    });
  }
}


/**
 * Resolve a QR token to table + restaurant info.
 * Used by the customer app.
 */
/**
 * Resolve a QR token to table + restaurant information
 * and create/reuse an active table session.
 *
 * Used by the customer app.
 */
async function resolveTableByToken(req, res) {
  const { token } = req.params;

  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    // ---------------------------------------------------------
    // 1. Find the table
    // ---------------------------------------------------------
    const tableResult = await client.query(
      `
      SELECT
        t.id,
        t.table_number,
        t.is_active,
        r.id AS restaurant_id,
        r.name AS restaurant_name
      FROM tables t
      JOIN restaurants r
        ON r.id = t.restaurant_id
      WHERE t.qr_token = $1
      FOR UPDATE OF t
      `,
      [token]
    );

    if (
      tableResult.rows.length === 0 ||
      !tableResult.rows[0].is_active
    ) {
      await client.query('ROLLBACK');

      return res.status(404).json({
        error: 'Table not found or inactive',
      });
    }

    const table = tableResult.rows[0];

    // ---------------------------------------------------------
    // 2. Check whether this table already has an active session
    // ---------------------------------------------------------
    const existingSession = await client.query(
      `
      SELECT
        id,
        session_token,
        status,
        started_at
      FROM table_sessions
      WHERE table_id = $1
        AND status = 'active'
      LIMIT 1
      `,
      [table.id]
    );

    // ---------------------------------------------------------
    // 3. TABLE IS ALREADY OCCUPIED
    // ---------------------------------------------------------
    if (existingSession.rows.length > 0) {
  const session = existingSession.rows[0];

  await client.query('COMMIT');

  return res.json({
    ...table,
    sessionId: session.id,
    sessionToken: session.session_token,
    sessionStatus: session.status,
    sessionStartedAt: session.started_at,
  });
}

    // ---------------------------------------------------------
    // 4. Create a NEW session
    // ---------------------------------------------------------
    const sessionToken = uuidv4();

    const newSession = await client.query(
      `
      INSERT INTO table_sessions
        (
          table_id,
          session_token,
          status,
          started_at
        )
      VALUES
        ($1, $2, 'active', NOW())
      RETURNING
        id,
        session_token,
        status,
        started_at
      `,
      [table.id, sessionToken]
    );

    const session = newSession.rows[0];

    // ---------------------------------------------------------
    // 5. Commit
    // ---------------------------------------------------------
    await client.query('COMMIT');

    // ---------------------------------------------------------
    // 6. Return table + NEW session
    // ---------------------------------------------------------
    return res.json({
      ...table,
      sessionId: session.id,
      sessionToken: session.session_token,
      sessionStatus: session.status,
      sessionStartedAt: session.started_at,
    });

  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error(
        'Rollback error:',
        rollbackError
      );
    }

    console.error(
      'resolveTableByToken error:',
      err
    );

    return res.status(500).json({
      error: 'Failed to resolve table',
    });

  } finally {
    client.release();
  }
}


/**
 * List all tables for a restaurant.
 */
async function listTables(req, res) {
  const requestedRestaurantId = Number(req.params.restaurantId);
  const restaurantId = Number(req.staff.restaurantId);

  if (!Number.isInteger(requestedRestaurantId) || requestedRestaurantId !== restaurantId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const result = await db.query(
      `
      SELECT *
      FROM tables
      WHERE restaurant_id = $1
      ORDER BY table_number
      `,
      [restaurantId]
    );

    res.json(result.rows);

  } catch (err) {
    console.error(
      'listTables error:',
      err
    );

    res.status(500).json({
      error: 'Failed to fetch tables',
    });
  }
}


/**
 * Toggle table active/inactive.
 */
async function toggleTableStatus(req, res) {
  const { tableId } = req.params;

  try {

    const result = await db.query(
      `
      UPDATE tables
      SET is_active = NOT is_active
      WHERE id = $1
      RETURNING *
      `,
      [tableId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Table not found',
      });
    }

    res.json(result.rows[0]);

  } catch (err) {

    console.error(
      'toggleTableStatus error:',
      err
    );

    res.status(500).json({
      error: 'Failed to update table status',
    });
  }
}


module.exports = {
  createTable,
  resolveTableByToken,
  listTables,
  toggleTableStatus,
};