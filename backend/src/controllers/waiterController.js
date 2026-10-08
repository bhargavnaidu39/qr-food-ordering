const db = require('../config/db');

const {
  emitNewWaiterRequest,
  emitWaiterRequestStatus,
} = require('../sockets');

/**
 * Customer calls waiter.
 */
async function callWaiter(req, res) {
  const {
    tableId,
    sessionToken,
    message,
  } = req.body;

  const numericTableId =
    Number(tableId);

  if (
    !Number.isInteger(numericTableId) ||
    !sessionToken
  ) {
    return res.status(400).json({
      error:
        'tableId and sessionToken are required',
    });
  }

  try {
    const tableResult = await db.query(
      `
      SELECT
        id,
        restaurant_id,
        is_active
      FROM tables
      WHERE id = $1
      LIMIT 1
      `,
      [numericTableId]
    );

    if (tableResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Table not found',
      });
    }

    const table =
      tableResult.rows[0];

    if (!table.is_active) {
      return res.status(400).json({
        error:
          'This table is currently inactive',
      });
    }

    // Verify the customer actually owns
    // an active session for this table.
    const sessionResult =
      await db.query(
        `
        SELECT
          id,
          table_id,
          session_token
        FROM table_sessions
        WHERE table_id = $1
          AND session_token = $2
          AND status = 'active'
        LIMIT 1
        `,
        [
          numericTableId,
          sessionToken,
        ]
      );

    if (
      sessionResult.rows.length === 0
    ) {
      return res.status(403).json({
        error:
          'Invalid or expired table session. Please scan the QR code again.',
      });
    }

    // Prevent duplicate active waiter requests.
    const existingResult =
      await db.query(
        `
        SELECT *
        FROM waiter_requests
        WHERE table_id = $1
          AND status IN (
            'pending',
            'accepted'
          )
        ORDER BY created_at DESC
        LIMIT 1
        `,
        [numericTableId]
      );

    if (existingResult.rows.length > 0) {
      return res.status(409).json({
        error:
          'A waiter request is already active for this table.',
        request:
          existingResult.rows[0],
      });
    }

    const cleanMessage =
      typeof message === 'string'
        ? message.trim().slice(0, 500)
        : 'Customer needs assistance';

    const result = await db.query(
      `
      INSERT INTO waiter_requests
        (
          table_id,
          restaurant_id,
          message
        )
      VALUES
        ($1, $2, $3)
      RETURNING *
      `,
      [
        table.id,
        table.restaurant_id,
        cleanMessage ||
          'Customer needs assistance',
      ]
    );

    const request =
      result.rows[0];

    emitNewWaiterRequest(
      request.restaurant_id,
      request
    );

    return res.status(201).json({
      message:
        'Waiter has been notified',
      request,
    });
  } catch (err) {
    console.error(
      'callWaiter error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to call waiter',
    });
  }
}

/**
 * Get waiter requests for restaurant.
 * Staff only.
 */
async function getWaiterRequests(
  req,
  res
) {
  const requestedRestaurantId =
    Number(req.params.restaurantId);

  const staffRestaurantId =
    Number(req.staff.restaurantId);

  const currentResult = await db.query(
    `
    SELECT status
    FROM waiter_requests
    WHERE id = $1
      AND restaurant_id = $2
    LIMIT 1
    `,
    [requestId, staffRestaurantId]
  );

  if (currentResult.rows.length === 0) {
    return res.status(404).json({
      error: 'Waiter request not found',
    });
  }

  const currentStatus = currentResult.rows[0].status;

  const allowedTransitions = {
    pending: ['accepted', 'rejected'],
    accepted: ['completed'],
    rejected: [],
    completed: [],
  };

  if (!allowedTransitions[currentStatus]?.includes(status)) {
    return res.status(409).json({
      error: `Cannot change waiter request from ${currentStatus} to ${status}`,
    });
  }

  if (
    !Number.isInteger(
      requestedRestaurantId
    ) ||
    requestedRestaurantId !==
      staffRestaurantId
  ) {
    return res.status(403).json({
      error: 'Access denied',
    });
  }

  try {
    const result = await db.query(
      `
      SELECT
        wr.*,
        t.table_number
      FROM waiter_requests wr
      JOIN tables t
        ON t.id = wr.table_id
      WHERE wr.restaurant_id = $1
      ORDER BY wr.created_at DESC
      `,
      [staffRestaurantId]
    );

    return res.json(
      result.rows
    );
  } catch (err) {
    console.error(
      'getWaiterRequests error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to fetch waiter requests',
    });
  }
}

/**
 * Get active waiter request for a table.
 */
async function getActiveWaiterRequest(
  req,
  res
) {
  const tableId =
    Number(req.params.tableId);

  const {
    sessionToken,
  } = req.query;

  if (
    !Number.isInteger(tableId) ||
    !sessionToken
  ) {
    return res.status(400).json({
      error:
        'tableId and sessionToken are required',
    });
  }

  try {
    const sessionResult =
      await db.query(
        `
        SELECT id
        FROM table_sessions
        WHERE table_id = $1
          AND session_token = $2
          AND status = 'active'
        LIMIT 1
        `,
        [
          tableId,
          sessionToken,
        ]
      );

    if (
      sessionResult.rows.length === 0
    ) {
      return res.status(403).json({
        error:
          'Invalid or expired table session',
      });
    }

    const result = await db.query(
      `
      SELECT *
      FROM waiter_requests
      WHERE table_id = $1
        AND status IN (
          'pending',
          'accepted'
        )
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [tableId]
    );

    return res.json({
      request:
        result.rows[0] || null,
    });
  } catch (err) {
    console.error(
      'getActiveWaiterRequest error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to load waiter request',
    });
  }
}

/**
 * Update waiter request status.
 * Staff only.
 */
async function updateWaiterRequestStatus(
  req,
  res
) {
  const requestId =
    Number(req.params.requestId);

  const { status } = req.body;

  const allowedStatuses = [
    'pending',
    'accepted',
    'rejected',
    'completed',
  ];

  if (!Number.isInteger(requestId)) {
    return res.status(400).json({
      error: 'Invalid request ID',
    });
  }

  if (
    !allowedStatuses.includes(status)
  ) {
    return res.status(400).json({
      error:
        'Invalid waiter request status',
    });
  }

  const staffRestaurantId =
    Number(req.staff.restaurantId);

  if (
    !Number.isInteger(
      staffRestaurantId
    )
  ) {
    return res.status(403).json({
      error: 'Access denied',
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
        AND restaurant_id = $3
      RETURNING *
      `,
      [
        status,
        requestId,
        staffRestaurantId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error:
          'Waiter request not found',
      });
    }

    const request =
      result.rows[0];

    emitWaiterRequestStatus(
      request.restaurant_id,
      request.table_id,
      request
    );

    return res.json(request);
  } catch (err) {
    console.error(
      'updateWaiterRequestStatus error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to update waiter request',
    });
  }
}

module.exports = {
  callWaiter,
  getWaiterRequests,
  getActiveWaiterRequest,
  updateWaiterRequestStatus,
};
