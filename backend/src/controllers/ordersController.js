const db = require('../config/db');
const sockets = require('../sockets');

/**
 * Place a new order.
 *
 * Body:
 * {
 *   tableId,
 *   sessionToken,
 *   items: [
 *     {
 *       menuItemId,
 *       quantity,
 *       notes
 *     }
 *   ],
 *   specialNotes
 * }
 *
 * A valid ACTIVE table session is required.
 */
async function placeOrder(req, res) {
  const {
    tableId,
    sessionToken,
    items,
    specialNotes,
  } = req.body;

  // ---------------------------------------------------------
  // Basic validation
  // ---------------------------------------------------------
  if (
    !tableId ||
    !sessionToken ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return res.status(400).json({
      error:
        'tableId, sessionToken and at least one item are required',
    });
  }

  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    // -------------------------------------------------------
    // 1. Verify table
    // -------------------------------------------------------
    const tableResult = await client.query(
      `
      SELECT
        id,
        restaurant_id,
        is_active
      FROM tables
      WHERE id = $1
      `,
      [tableId]
    );

    if (
      tableResult.rows.length === 0 ||
      !tableResult.rows[0].is_active
    ) {
      throw {
        status: 400,
        message: 'Invalid or inactive table',
      };
    }

    const table = tableResult.rows[0];
    const restaurantId = table.restaurant_id;

    // -------------------------------------------------------
    // 2. Verify ACTIVE table session
    // -------------------------------------------------------
    const sessionResult = await client.query(
      `
      SELECT
        id,
        table_id,
        session_token,
        status
      FROM table_sessions
      WHERE session_token = $1
        AND table_id = $2
        AND status = 'active'
      LIMIT 1
      `,
      [sessionToken, tableId]
    );

    if (sessionResult.rows.length === 0) {
      throw {
        status: 403,
        message:
          'Invalid or expired table session. Please scan the QR code again.',
      };
    }

    const session = sessionResult.rows[0];

    // -------------------------------------------------------
    // 3. Fetch menu items
    // -------------------------------------------------------
    const menuItemIds = items.map(
      (item) => Number(item.menuItemId)
    );

    const menuResult = await client.query(
      `
      SELECT
        id,
        price,
        is_available
      FROM menu_items
      WHERE id = ANY($1::int[])
        AND restaurant_id = $2
      `,
      [menuItemIds, restaurantId]
    );

    const menuMap = new Map(
      menuResult.rows.map((row) => [
        row.id,
        row,
      ])
    );

    // -------------------------------------------------------
    // 4. Validate menu items
    // -------------------------------------------------------
    for (const item of items) {
      const menuItemId = Number(item.menuItemId);
      const menuItem = menuMap.get(menuItemId);

      if (!menuItem) {
        throw {
          status: 400,
          message:
            `Menu item ${item.menuItemId} not found`,
        };
      }

      if (!menuItem.is_available) {
        throw {
          status: 400,
          message:
            `Item ${item.menuItemId} is currently unavailable`,
        };
      }

      if (
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        throw {
          status: 400,
          message:
            `Invalid quantity for menu item ${item.menuItemId}`,
        };
      }
    }

    // -------------------------------------------------------
    // 5. Check for existing active order
    // -------------------------------------------------------
    const existingOrderResult = await client.query(
      `
      SELECT
        o.id,
        o.status
      FROM orders o
      WHERE o.session_id = $1
        AND o.table_id = $2
        AND o.status NOT IN ('served', 'cancelled')
      ORDER BY o.created_at DESC
      LIMIT 1
      `,
      [
        session.id,
        tableId,
      ]
    );

    // -------------------------------------------------------
    // Reject if this table already has an active order
    // -------------------------------------------------------
    if (existingOrderResult.rows.length > 0) {
      const existingOrder = existingOrderResult.rows[0];

      throw {
        status: 409,
        message:
          `Table already has an active order (#${existingOrder.id}). ` +
          `Please wait until the current order is served.`,
      };
    }

    // -------------------------------------------------------
    // 6. Calculate total using server-side prices
    // -------------------------------------------------------
    const total = items.reduce(
      (sum, item) => {
        const menuItemId = Number(item.menuItemId);

        const price = parseFloat(
          menuMap.get(menuItemId).price
        );

        return sum + price * item.quantity;
      },
      0
    );

    // -------------------------------------------------------
    // 7. Create order WITH session_id
    // -------------------------------------------------------
    const orderResult = await client.query(
      `
      INSERT INTO orders
        (
          restaurant_id,
          table_id,
          session_id,
          total_amount,
          special_notes
        )
      VALUES
        ($1, $2, $3, $4, $5)
      RETURNING *
      `,
      [
        restaurantId,
        tableId,
        session.id,
        total,
        specialNotes || null,
      ]
    );

    const order = orderResult.rows[0];

    // -------------------------------------------------------
    // 8. Insert order items
    // -------------------------------------------------------
    const insertedItems = [];

    for (const item of items) {
      const menuItemId = Number(item.menuItemId);
      const menuItem = menuMap.get(menuItemId);

      const itemResult = await client.query(
        `
        INSERT INTO order_items
          (
            order_id,
            menu_item_id,
            quantity,
            unit_price,
            notes
          )
        VALUES
          ($1, $2, $3, $4, $5)
        RETURNING *
        `,
        [
          order.id,
          menuItemId,
          item.quantity,
          menuItem.price,
          item.notes || null,
        ]
      );

      insertedItems.push(
        itemResult.rows[0]
      );
    }

    // -------------------------------------------------------
    // 9. Commit transaction
    // -------------------------------------------------------
    await client.query('COMMIT');

    // -------------------------------------------------------
    // 10. Notify kitchen
    // -------------------------------------------------------
    const fullOrder = {
      ...order,
      items: insertedItems,
    };

    sockets.emitNewOrder(
      restaurantId,
      fullOrder
    );

    // -------------------------------------------------------
    // 11. Response
    // -------------------------------------------------------
    return res.status(201).json(fullOrder);

  } catch (err) {
    // Rollback transaction
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error(
        'Rollback error:',
        rollbackError
      );
    }

    console.error(
      'placeOrder error:',
      err
    );

    return res.status(
      err.status || 500
    ).json({
      error:
        err.message ||
        'Failed to place order',
    });

  } finally {
    client.release();
  }
}

/**
 * Get all active orders for a kitchen dashboard.
 */
async function getActiveOrders(req, res) {
  const requestedRestaurantId = Number(req.params.restaurantId);
  const restaurantId = Number(req.staff.restaurantId);

  if (!Number.isInteger(requestedRestaurantId) || requestedRestaurantId !== restaurantId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const ordersResult = await db.query(
      `
      SELECT *
      FROM orders
      WHERE restaurant_id = $1
        AND status NOT IN ('served', 'cancelled')
      ORDER BY created_at ASC
      `,
      [restaurantId]
    );

    const orderIds = ordersResult.rows.map(
      (order) => order.id
    );

    let itemsByOrder = {};

    if (orderIds.length > 0) {
      const itemsResult = await db.query(
        `
        SELECT
          oi.*,
          mi.name,
          mi.station
        FROM order_items oi
        JOIN menu_items mi
          ON mi.id = oi.menu_item_id
        WHERE oi.order_id = ANY($1::int[])
        `,
        [orderIds]
      );

      itemsByOrder = itemsResult.rows.reduce(
        (acc, item) => {
          (acc[item.order_id] ||= []).push(item);
          return acc;
        },
        {}
      );
    }

    const orders = ordersResult.rows.map(
      (order) => ({
        ...order,
        items: itemsByOrder[order.id] || [],
      })
    );

    res.json(orders);

  } catch (err) {
    console.error(
      'getActiveOrders error:',
      err
    );

    res.status(500).json({
      error: 'Failed to fetch active orders',
    });
  }
}

/**
 * Get order by ID.
 */
async function getOrderById(req, res) {
  const orderId = Number(req.params.orderId);
  const { sessionToken } = req.query;

  if (!Number.isInteger(orderId) || !sessionToken) {
    return res.status(400).json({ error: 'orderId and sessionToken are required' });
  }

  try {
    const result = await db.query(
      `
      SELECT o.*
      FROM orders o
      JOIN table_sessions ts ON ts.id = o.session_id
      WHERE o.id = $1
        AND ts.session_token = $2
        AND ts.status IN ('active', 'closed')
      LIMIT 1
      `,
      [orderId, sessionToken]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('getOrderById error:', err);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
}

/**
 * Get order bill.
 */
async function getOrderBill(req, res) {
  const orderId = Number(req.params.orderId);
  const { sessionToken } = req.query;

  if (!Number.isInteger(orderId) || !sessionToken) {
    return res.status(400).json({ error: 'orderId and sessionToken are required' });
  }

  try {
    // -------------------------------------------------------
    // Order details
    // -------------------------------------------------------
    const orderResult = await db.query(
      `
      SELECT
        o.id,
        o.total_amount,
        o.status,
        o.payment_status,
        o.payment_method,
        o.paid_at,
        o.created_at,
        t.table_number,
        r.name AS restaurant_name
      FROM orders o
      JOIN tables t
        ON o.table_id = t.id
      JOIN restaurants r
        ON o.restaurant_id = r.id
      JOIN table_sessions ts
        ON ts.id = o.session_id
      
        ON o.restaurant_id = r.id
      WHERE o.id = $1
      `,
      [orderId, sessionToken]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Order not found',
      });
    }

    // -------------------------------------------------------
    // Order items
    // -------------------------------------------------------
    const itemsResult = await db.query(
      `
      SELECT
        mi.name,
        oi.quantity,
        oi.unit_price
      FROM order_items oi
      JOIN menu_items mi
        ON mi.id = oi.menu_item_id
      WHERE oi.order_id = $1
      ORDER BY mi.name
      `,
      [orderId]
    );

    res.json({
      order: orderResult.rows[0],
      items: itemsResult.rows,
    });

  } catch (err) {
    console.error(
      'getOrderBill error:',
      err
    );

    res.status(500).json({
      error: 'Failed to fetch bill',
    });
  }
}

/**
 * Update overall order status.
 *
 * Allowed transitions:
 *
 * placed     -> accepted / cancelled
 * accepted   -> preparing / cancelled
 * preparing  -> ready / cancelled
 * ready      -> served
 * served     -> nothing
 * cancelled  -> nothing
 */
async function updateOrderStatus(req, res) {
  const { orderId } = req.params;
  const { status } = req.body;

  const allowedStatuses = [
    'placed',
    'accepted',
    'preparing',
    'ready',
    'served',
    'cancelled',
  ];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      error: 'Invalid order status',
    });
  }

  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    // -------------------------------------------------------
    // 1. Get order
    // -------------------------------------------------------
    const existingOrderResult = await client.query(
      `
      SELECT
        id,
        restaurant_id,
        table_id,
        session_id,
        status
      FROM orders
      WHERE id = $1
      FOR UPDATE
      `,
      [orderId]
    );

    if (existingOrderResult.rows.length === 0) {
      await client.query('ROLLBACK');

      return res.status(404).json({
        error: 'Order not found',
      });
    }

    const existingOrder =
      existingOrderResult.rows[0];

    // -------------------------------------------------------
    // 2. Validate status transition
    // -------------------------------------------------------
    const allowedTransitions = {
      placed: [
        'accepted',
        'cancelled',
      ],

      accepted: [
        'preparing',
        'cancelled',
      ],

      preparing: [
        'ready',
        'cancelled',
      ],

      ready: [
        'served',
      ],

      served: [],

      cancelled: [],
    };

    if (
      !allowedTransitions[
        existingOrder.status
      ].includes(status)
    ) {
      await client.query('ROLLBACK');

      return res.status(409).json({
        error:
          `Cannot change order status from ` +
          `${existingOrder.status} to ${status}`,
      });
    }

    // -------------------------------------------------------
    // 3. Update order status
    // -------------------------------------------------------
    let statusUpdateQuery = `
      UPDATE orders
      SET
        status = $1,
        updated_at = NOW()
    `;

    const queryParams = [
      status,
      orderId,
    ];

    if (status === 'accepted') {
      statusUpdateQuery += `,
        accepted_at = NOW()
      `;
    }

    if (status === 'ready') {
      statusUpdateQuery += `,
        ready_at = NOW()
      `;
    }

    if (status === 'served') {
      statusUpdateQuery += `,
        served_at = NOW()
      `;
    }

    statusUpdateQuery += `
      WHERE id = $2
      RETURNING *
    `;

    const orderResult = await client.query(
      statusUpdateQuery,
      queryParams
    );

    const updatedOrder =
      orderResult.rows[0];

    // -------------------------------------------------------
    // 4. If served, close table session
    // -------------------------------------------------------
    if (
      status === 'served' &&
      existingOrder.session_id
    ) {
      await client.query(
        `
        UPDATE table_sessions
        SET
          status = 'closed',
          ended_at = NOW()
        WHERE id = $1
          AND status = 'active'
        `,
        [existingOrder.session_id]
      );

      console.log(
        `Table session ${existingOrder.session_id} ` +
        `closed for served order ${orderId}`
      );
    }

    // -------------------------------------------------------
    // 5. Commit transaction
    // -------------------------------------------------------
    await client.query('COMMIT');

    // -------------------------------------------------------
    // 6. Notify kitchen/customer/admin
    // -------------------------------------------------------
    sockets.emitOrderStatusChange(
      existingOrder.restaurant_id,
      updatedOrder
    );

    // -------------------------------------------------------
    // 7. Response
    // -------------------------------------------------------
    return res.json(updatedOrder);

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
      '================================='
    );
    console.error(
      'UPDATE ORDER STATUS ERROR'
    );
    console.error(
      'orderId:',
      orderId
    );
    console.error(
      'requested status:',
      status
    );
    console.error(
      'message:',
      err.message
    );
    console.error(
      'code:',
      err.code
    );
    console.error(
      'detail:',
      err.detail
    );
    console.error(
      'hint:',
      err.hint
    );
    console.error(
      'stack:',
      err.stack
    );
    console.error(
      '================================='
    );

    return res.status(
      err.status || 500
    ).json({
      error:
        err.message ||
        'Failed to update order status',
    });

  } finally {
    client.release();
  }
}

/**
 * Update a single dish's status.
 *
 * Allowed item statuses:
 * pending
 * preparing
 * ready
 * served
 * cancelled
 */
async function updateOrderItemStatus(req, res) {
  const {
    orderItemId,
  } = req.params;

  const {
    itemStatus,
  } = req.body;

  const allowedStatuses = [
    'pending',
    'preparing',
    'ready',
    'served',
    'cancelled',
  ];

  if (!allowedStatuses.includes(itemStatus)) {
    return res.status(400).json({
      error: 'Invalid item status',
    });
  }

  try {
    const existingItem = await db.query(
      `
      SELECT oi.item_status, o.restaurant_id, o.table_id
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE oi.id = $1
      LIMIT 1
      `,
      [orderItemId]
    );

    if (existingItem.rows.length === 0) {
      return res.status(404).json({ error: 'Order item not found' });
    }

    const current = existingItem.rows[0];
    const restaurantId = Number(req.staff.restaurantId);

    if (Number(current.restaurant_id) !== restaurantId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const allowedTransitions = {
      pending: ['preparing', 'cancelled'],
      preparing: ['ready', 'cancelled'],
      ready: ['served'],
      served: [],
      cancelled: [],
    };

    if (!allowedTransitions[current.item_status]?.includes(itemStatus)) {
      return res.status(409).json({
        error: `Cannot change item status from ${current.item_status} to ${itemStatus}`,
      });
    }

    const result = await db.query(
      `
      UPDATE order_items
      SET item_status = $1
      WHERE id = $2
        AND item_status = $3
      RETURNING *
      `,
      [itemStatus, orderItemId, current.item_status]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Order item not found',
      });
    }

    const item = result.rows[0];

    // -------------------------------------------------------
    // Get order information for socket notification
    // -------------------------------------------------------
    const orderResult = await db.query(
      `
      SELECT
        restaurant_id,
        table_id
      FROM orders
      WHERE id = $1
      `,
      [item.order_id]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Parent order not found',
      });
    }

    const {
      restaurant_id,
      table_id,
    } = orderResult.rows[0];

    // -------------------------------------------------------
    // Notify kitchen/customer/admin
    // -------------------------------------------------------
    sockets.emitItemStatusChange(
      restaurant_id,
      {
        table_id,
        order_id: item.order_id,
        item,
      }
    );

    return res.json(item);

  } catch (err) {
    console.error(
      'updateOrderItemStatus error:',
      err
    );

    res.status(500).json({
      error: 'Failed to update item status',
    });
  }
}

/**
 * Basic operational analytics for the admin dashboard.
 */
async function getAnalytics(req, res) {
  const requestedRestaurantId = Number(req.params.restaurantId);
  const restaurantId = Number(req.staff.restaurantId);
  const { days = 7 } = req.query;

  if (!Number.isInteger(requestedRestaurantId) || requestedRestaurantId !== restaurantId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const totalsResult = await db.query(
      `
      SELECT
        COUNT(*) AS total_orders,
        COALESCE(
          SUM(total_amount),
          0
        ) AS total_revenue,

        COALESCE(
          AVG(
            EXTRACT(
              EPOCH FROM (
                accepted_at - created_at
              )
            )
          ),
          0
        ) AS avg_accept_seconds,

        COALESCE(
          AVG(
            EXTRACT(
              EPOCH FROM (
                ready_at - created_at
              )
            )
          ),
          0
        ) AS avg_prep_seconds

      FROM orders

      WHERE restaurant_id = $1
        AND created_at >=
          NOW() -
          ($2 || ' days')::interval
      `,
      [
        restaurantId,
        days,
      ]
    );

    const byStatusResult = await db.query(
      `
      SELECT
        status,
        COUNT(*) AS count
      FROM orders
      WHERE restaurant_id = $1
        AND created_at >=
          NOW() -
          ($2 || ' days')::interval
      GROUP BY status
      `,
      [
        restaurantId,
        days,
      ]
    );

    const byDayResult = await db.query(
      `
      SELECT
        DATE(created_at) AS day,
        COUNT(*) AS count,
        COALESCE(
          SUM(total_amount),
          0
        ) AS revenue
      FROM orders
      WHERE restaurant_id = $1
        AND created_at >=
          NOW() -
          ($2 || ' days')::interval
      GROUP BY DATE(created_at)
      ORDER BY day
      `,
      [
        restaurantId,
        days,
      ]
    );

    res.json({
      totals: totalsResult.rows[0],
      byStatus: byStatusResult.rows,
      byDay: byDayResult.rows,
    });

  } catch (err) {
    console.error(
      'getAnalytics error:',
      err
    );

    res.status(500).json({
      error: 'Failed to fetch analytics',
    });
  }
}

/**
 * Customer cancels an order.
 *
 * Currently allowed only while order is placed.
 */
async function cancelOrder(req, res) {
  const orderId = Number(req.params.orderId);
  const { sessionToken } = req.body;

  if (!Number.isInteger(orderId) || !sessionToken) {
    return res.status(400).json({ error: 'orderId and sessionToken are required' });
  }

  try {
    const existing = await db.query(
      `
      SELECT o.*
      FROM orders o
      JOIN table_sessions ts ON ts.id = o.session_id
      WHERE o.id = $1
        AND ts.session_token = $2
        AND ts.status IN ('active', 'closed')
      LIMIT 1
      `,
      [orderId, sessionToken]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = existing.rows[0];

    if (order.status !== 'placed') {
      return res.status(400).json({ error: 'Order can no longer be cancelled.' });
    }

    const result = await db.query(
      `
      UPDATE orders
      SET status = 'cancelled', updated_at = NOW()
      WHERE id = $1 AND status = 'placed'
      RETURNING *
      `,
      [orderId]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({ error: 'Order status changed. Please refresh.' });
    }

    const updatedOrder = result.rows[0];

    sockets.emitOrderStatusChange(updatedOrder.restaurant_id, updatedOrder);

    res.json(updatedOrder);
  } catch (err) {
    console.error('cancelOrder error:', err);
    res.status(500).json({ error: 'Failed to cancel order' });
  }
}

/**
 * Get all pending payments for a restaurant.
 */
async function getPendingPayments(req, res) {
  const requestedRestaurantId = Number(req.params.restaurantId);
  const restaurantId = Number(req.staff.restaurantId);

  if (!Number.isInteger(requestedRestaurantId) || requestedRestaurantId !== restaurantId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const result = await db.query(
      `
      SELECT
        o.id,
        o.table_id,
        o.total_amount,
        o.payment_status,
        o.created_at,
        t.table_number
      FROM orders o
      JOIN tables t
        ON o.table_id = t.id
      WHERE o.restaurant_id = $1
        AND o.status = 'served'
        AND o.payment_status = 'pending'
      ORDER BY o.created_at ASC
      `,
      [restaurantId]
    );

    res.json(result.rows);

  } catch (err) {
    console.error(
      err
    );

    res.status(500).json({
      error: 'Failed to fetch pending payments',
    });
  }
}

/**
 * Get all paid orders.
 */
async function getPaidOrders(req, res) {
  const requestedRestaurantId = Number(req.params.restaurantId);
  const restaurantId = Number(req.staff.restaurantId);

  if (!Number.isInteger(requestedRestaurantId) || requestedRestaurantId !== restaurantId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const result = await db.query(
      `
      SELECT
        o.id,
        o.total_amount,
        o.payment_method,
        o.payment_status,
        o.paid_at,
        o.created_at,
        t.table_number
      FROM orders o
      JOIN tables t
        ON o.table_id = t.id
      WHERE o.restaurant_id = $1
        AND o.payment_status = 'paid'
      ORDER BY o.paid_at DESC
      `,
      [restaurantId]
    );

    res.json(result.rows);

  } catch (err) {
    console.error(
      err
    );

    res.status(500).json({
      error: 'Failed to fetch paid orders',
    });
  }
}

/**
 * Mark an order as paid.
 */
async function markOrderPaid(req, res) {
  const {
    orderId,
  } = req.params;

  const {
    paymentMethod,
  } = req.body;

  try {
    const result = await db.query(
      `
      UPDATE orders
      SET
        payment_status = 'paid',
        payment_method = $1,
        paid_at = NOW()
      WHERE id = $2
        AND restaurant_id = $3
        AND status = 'served'
        AND payment_status = 'pending'
      RETURNING *
      `,
      [
        paymentMethod,
        orderId,
        Number(req.staff.restaurantId),
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Order not found',
      });
    }

    const order = result.rows[0];

    // -------------------------------------------------------
    // Real-time payment update
    // -------------------------------------------------------
    sockets.emitPaymentUpdate(
      order.restaurant_id,
      order
    );

    res.json(order);

  } catch (err) {
    console.error(
      'markOrderPaid error:',
      err
    );

    res.status(500).json({
      error: 'Failed to update payment.',
    });
  }
}

module.exports = {
  placeOrder,
  getOrderById,
  getOrderBill,
  cancelOrder,
  getActiveOrders,
  updateOrderStatus,
  updateOrderItemStatus,
  getAnalytics,
  getPendingPayments,
  getPaidOrders,
  markOrderPaid,
};
