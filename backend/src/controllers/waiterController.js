const db = require('../config/db');

const {
  emitNewWaiterRequest,
  emitWaiterRequestStatus,
} = require('../sockets');

/**
 * Customer calls waiter
 */
async function callWaiter(req, res) {
  const { tableId, restaurantId, message } = req.body;

  try {
    const result = await db.query(
      `
      INSERT INTO waiter_requests
        (table_id, restaurant_id, message)
      VALUES
        ($1, $2, $3)
      RETURNING *
      `,
      [
        tableId,
        restaurantId,
        message || 'Customer needs assistance',
      ]
    );

    const request = result.rows[0];

    // Notify Kitchen immediately
emitNewWaiterRequest(
  request.restaurant_id,
  request
);
    res.status(201).json({
      message: 'Waiter has been notified',
      request,
    });

  } catch (err) {
    console.error('callWaiter error:', err);

    res.status(500).json({
      error: 'Failed to call waiter',
    });
  }
}


/**
 * Get waiter requests for restaurant
 */
async function getWaiterRequests(req, res) {
  const { restaurantId } = req.params;

  try {
    const result = await db.query(
      `
      SELECT
        wr.*,
        t.table_number
      FROM waiter_requests wr
      JOIN tables t ON t.id = wr.table_id
      WHERE wr.restaurant_id = $1
      ORDER BY wr.created_at DESC
      `,
      [restaurantId]
    );

    res.json(result.rows);

  } catch (err) {
    console.error('getWaiterRequests error:', err);

    res.status(500).json({
      error: 'Failed to fetch waiter requests',
    });
  }
}


/**
 * Get active waiter request for a table
 */
async function getActiveWaiterRequest(req, res) {
  const { tableId } = req.params;

  try {
    const result = await db.query(
      `
      SELECT *
      FROM waiter_requests
      WHERE table_id = $1
        AND status IN ('pending', 'accepted')
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [tableId]
    );

    res.json({
      request: result.rows[0] || null,
    });

  } catch (err) {
    console.error(
      'getActiveWaiterRequest error:',
      err
    );

    res.status(500).json({
      error: 'Failed to load waiter request',
    });
  }
}


/**
 * Update waiter request status
 */
async function updateWaiterRequestStatus(req, res) {
  const { requestId } = req.params;
  const { status } = req.body;

  const allowedStatuses = [
    'pending',
    'accepted',
    'rejected',
    'completed',
  ];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      error: 'Invalid waiter request status',
    });
  }

  try {
    const result = await db.query(
  `
  UPDATE waiter_requests
  SET
    status = $1::varchar,
    completed_at =
      CASE
        WHEN $1::varchar = 'completed'
        THEN NOW()
        ELSE completed_at
      END
  WHERE id = $2
  RETURNING *
  `,
  [status, requestId]
);
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Waiter request not found',
      });
    }

    const request = result.rows[0];

    // Notify Customer + Kitchen immediately
   emitWaiterRequestStatus(
  request.restaurant_id,
  request.table_id,
  request
);
    res.json(request);

  } catch (err) {
    console.error(
      'updateWaiterRequestStatus error:',
      err
    );

    res.status(500).json({
      error: 'Failed to update waiter request',
    });
  }
}


module.exports = {
  callWaiter,
  getWaiterRequests,
  getActiveWaiterRequest,
  updateWaiterRequestStatus,
};