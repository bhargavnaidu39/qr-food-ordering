const { v4: uuidv4 } = require('uuid');
const QRCode = require('qrcode');
const db = require('../config/db');

/**
 * Create a table and generate its QR code.
 */
async function createTable(req, res) {
  const { tableNumber } = req.body;

  const restaurantId = Number(
    req.staff.restaurantId
  );

  if (!Number.isInteger(restaurantId)) {
    return res.status(403).json({
      error: 'Access denied',
    });
  }

  if (!tableNumber || !String(tableNumber).trim()) {
    return res.status(400).json({
      error: 'Table number is required',
    });
  }

  if (String(tableNumber).trim().length > 20) {
    return res.status(400).json({
      error: 'Table number must be 20 characters or fewer',
    });
  }

  const customerUrl = String(
    process.env.FRONTEND_CUSTOMER_URL || ''
  ).trim();

  if (!customerUrl) {
    return res.status(500).json({
      error: 'FRONTEND_CUSTOMER_URL is not configured',
    });
  }

  let parsedCustomerUrl;
  try {
    parsedCustomerUrl = new URL(customerUrl);
  } catch {
    return res.status(500).json({
      error: 'FRONTEND_CUSTOMER_URL must be a valid absolute URL',
    });
  }

  if (!['http:', 'https:'].includes(parsedCustomerUrl.protocol)) {
    return res.status(500).json({
      error: 'FRONTEND_CUSTOMER_URL must use HTTP or HTTPS',
    });
  }

  const normalizedCustomerUrl = customerUrl.replace(/\/$/, '');
  const qrToken = uuidv4();
  const orderingUrl = `${normalizedCustomerUrl}/#/order/${qrToken}`;

  try {
    // Generate the QR before inserting so a QR generation error cannot
    // leave an unreachable table record in the database.
    const qrDataUrl = await QRCode.toDataURL(orderingUrl);

    const result = await db.query(
      `
      INSERT INTO tables
        (restaurant_id, table_number, qr_token)
      VALUES
        ($1, $2, $3)
      RETURNING *
      `,
      [
        restaurantId,
        String(tableNumber).trim(),
        qrToken,
      ]
    );

    const table = result.rows[0];

    return res.status(201).json({
      ...table,
      orderingUrl,
      qrDataUrl,
    });
  } catch (err) {
    console.error(
      'createTable error:',
      err
    );

    if (err.code === '23505') {
      return res.status(409).json({
        error:
          'Table number already exists for this restaurant',
      });
    }

    return res.status(500).json({
      error: 'Failed to create table',
    });
  }
}

/**
 * Resolve a QR token to table + restaurant information
 * and create/reuse an active table session.
 *
 * Used by the customer app.
 */
async function resolveTableByToken(req, res) {
  const { token } = req.params;

  if (!token) {
    return res.status(400).json({
      error: 'QR token is required',
    });
  }

  const client = await db.getClient();

  try {
    await client.query('BEGIN');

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

    const existingSession =
      await client.query(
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

    if (existingSession.rows.length > 0) {
      const session =
        existingSession.rows[0];

      await client.query('COMMIT');

      return res.json({
        ...table,
        sessionId: session.id,
        sessionToken:
          session.session_token,
        sessionStatus:
          session.status,
        sessionStartedAt:
          session.started_at,
      });
    }

    const sessionToken = uuidv4();

    const newSession =
      await client.query(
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
        [
          table.id,
          sessionToken,
        ]
      );

    const session =
      newSession.rows[0];

    await client.query('COMMIT');

    return res.json({
      ...table,
      sessionId: session.id,
      sessionToken:
        session.session_token,
      sessionStatus:
        session.status,
      sessionStartedAt:
        session.started_at,
    });
  } catch (err) {
    try {
      await client.query(
        'ROLLBACK'
      );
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
  const requestedRestaurantId =
    Number(req.params.restaurantId);

  const restaurantId =
    Number(req.staff.restaurantId);

  if (
    !Number.isInteger(
      requestedRestaurantId
    ) ||
    requestedRestaurantId !==
      restaurantId
  ) {
    return res.status(403).json({
      error: 'Access denied',
    });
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

    return res.json(result.rows);
  } catch (err) {
    console.error(
      'listTables error:',
      err
    );

    return res.status(500).json({
      error: 'Failed to fetch tables',
    });
  }
}

/**
 * Toggle table active/inactive.
 */
async function toggleTableStatus(req, res) {
  const { tableId } = req.params;

  const restaurantId =
    Number(req.staff.restaurantId);

  if (!Number.isInteger(restaurantId)) {
    return res.status(403).json({
      error: 'Access denied',
    });
  }

  if (!tableId) {
    return res.status(400).json({
      error: 'Table ID is required',
    });
  }

  try {
    const result = await db.query(
      `
      UPDATE tables
      SET is_active = NOT is_active
      WHERE id = $1
        AND restaurant_id = $2
      RETURNING *
      `,
      [
        tableId,
        restaurantId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Table not found',
      });
    }

    return res.json(
      result.rows[0]
    );
  } catch (err) {
    console.error(
      'toggleTableStatus error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to update table status',
    });
  }
}

module.exports = {
  createTable,
  resolveTableByToken,
  listTables,
  toggleTableStatus,
};
