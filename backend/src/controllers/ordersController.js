const db = require('../config/db');
const sockets = require('../sockets');

/**
 * Place a new order.
 */
async function placeOrder(req, res) {
  const {
    tableId,
    sessionToken,
    items,
    specialNotes,
  } = req.body;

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

  const numericTableId = Number(tableId);

  if (!Number.isInteger(numericTableId)) {
    return res.status(400).json({
      error: 'Invalid table ID',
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
      FOR UPDATE
      `,
      [numericTableId]
    );

    if (tableResult.rows.length === 0) {
      throw {
        status: 404,
        message: 'Table not found',
      };
    }

    const table = tableResult.rows[0];

    if (!table.is_active) {
      throw {
        status: 400,
        message: 'This table is inactive',
      };
    }

    const restaurantId = Number(
      table.restaurant_id
    );

    // -------------------------------------------------------
    // 2. Verify active table session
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
      [
        sessionToken,
        numericTableId,
      ]
    );

    if (sessionResult.rows.length === 0) {
      throw {
        status: 403,
        message:
          'Invalid or expired table session. Please scan the QR code again.',
      };
    }

    const session =
      sessionResult.rows[0];

    // -------------------------------------------------------
    // 3. Validate item input
    // -------------------------------------------------------

    const normalizedItems = [];

    for (const item of items) {
      const menuItemId =
        Number(item.menuItemId);

      const quantity =
        Number(item.quantity);

      if (!Number.isInteger(menuItemId)) {
        throw {
          status: 400,
          message: 'Invalid menu item ID',
        };
      }

      if (
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        quantity > 50
      ) {
        throw {
          status: 400,
          message:
            `Invalid quantity for menu item ${menuItemId}`,
        };
      }

      normalizedItems.push({
        menuItemId,
        quantity,
        notes:
          typeof item.notes === 'string'
            ? item.notes.trim().slice(0, 500)
            : null,
      });
    }

    // -------------------------------------------------------
    // 4. Fetch menu items from THIS restaurant
    // -------------------------------------------------------

    const menuItemIds = [
      ...new Set(
        normalizedItems.map(
          (item) => item.menuItemId
        )
      ),
    ];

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
      [
        menuItemIds,
        restaurantId,
      ]
    );

    const menuMap = new Map(
      menuResult.rows.map(
        (row) => [
          Number(row.id),
          row,
        ]
      )
    );

    // -------------------------------------------------------
    // 5. Validate every menu item
    // -------------------------------------------------------

    for (const item of normalizedItems) {
      const menuItem =
        menuMap.get(item.menuItemId);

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
    }

    // -------------------------------------------------------
    // 6. Prevent duplicate active orders
    // -------------------------------------------------------

    const existingOrderResult =
      await client.query(
        `
        SELECT
          id,
          status
        FROM orders
        WHERE session_id = $1
          AND table_id = $2
          AND status NOT IN (
            'served',
            'cancelled'
          )
        ORDER BY created_at DESC
        LIMIT 1
        FOR UPDATE
        `,
        [
          session.id,
          numericTableId,
        ]
      );

    if (existingOrderResult.rows.length > 0) {
      const existingOrder =
        existingOrderResult.rows[0];

      throw {
        status: 409,
        message:
          `Table already has an active order (#${existingOrder.id}). ` +
          `Please wait until the current order is served.`,
      };
    }

    // -------------------------------------------------------
    // 7. Calculate total using database prices
    // -------------------------------------------------------

    const total =
      normalizedItems.reduce(
        (sum, item) => {
          const menuItem =
            menuMap.get(
              item.menuItemId
            );

          const price =
            Number(menuItem.price);

          return (
            sum +
            price * item.quantity
          );
        },
        0
      );

    // -------------------------------------------------------
    // 8. Create order
    // -------------------------------------------------------

    const orderResult =
      await client.query(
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
          numericTableId,
          session.id,
          total.toFixed(2),
          typeof specialNotes === 'string'
            ? specialNotes
                .trim()
                .slice(0, 1000)
            : null,
        ]
      );

    const order =
      orderResult.rows[0];

    // -------------------------------------------------------
    // 9. Insert order items
    // -------------------------------------------------------

    const insertedItems = [];

    for (const item of normalizedItems) {
      const menuItem =
        menuMap.get(
          item.menuItemId
        );

      const itemResult =
        await client.query(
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
            item.menuItemId,
            item.quantity,
            menuItem.price,
            item.notes,
          ]
        );

      insertedItems.push(
        itemResult.rows[0]
      );
    }

    // -------------------------------------------------------
    // 10. Commit
    // -------------------------------------------------------

    await client.query('COMMIT');

    // -------------------------------------------------------
    // 11. Notify kitchen
    // -------------------------------------------------------

    const fullOrder = {
      ...order,
      items: insertedItems,
    };

    sockets.emitNewOrder(
      restaurantId,
      fullOrder
    );

    return res.status(201).json(
      fullOrder
    );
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
 * Get all active orders for kitchen.
 */
async function getActiveOrders(
  req,
  res
) {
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
    const ordersResult =
      await db.query(
        `
        SELECT
          o.*,
          t.table_number
        FROM orders o
        JOIN tables t
          ON t.id = o.table_id
        WHERE o.restaurant_id = $1
          AND status NOT IN (
            'served',
            'cancelled'
          )
        ORDER BY created_at ASC
        `,
        [restaurantId]
      );

    const orderIds =
      ordersResult.rows.map(
        (order) => order.id
      );

    let itemsByOrder = {};

    if (orderIds.length > 0) {
      const itemsResult =
        await db.query(
          `
          SELECT
            oi.*,
            mi.name,
            mi.station
          FROM order_items oi
          LEFT JOIN menu_items mi
            ON mi.id = oi.menu_item_id
          WHERE oi.order_id =
            ANY($1::int[])
          ORDER BY oi.id
          `,
          [orderIds]
        );

      itemsByOrder =
        itemsResult.rows.reduce(
          (acc, item) => {
            if (!acc[item.order_id]) {
              acc[item.order_id] = [];
            }

            acc[item.order_id].push(
              item
            );

            return acc;
          },
          {}
        );
    }

    const orders =
      ordersResult.rows.map(
        (order) => ({
          ...order,
          items:
            itemsByOrder[
              order.id
            ] || [],
        })
      );

    return res.json(orders);
  } catch (err) {
    console.error(
      'getActiveOrders error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to fetch active orders',
    });
  }
}

/**
 * Get a customer order.
 */
async function getOrderById(
  req,
  res
) {
  const orderId =
    Number(req.params.orderId);

  const {
    sessionToken,
  } = req.query;

  if (
    !Number.isInteger(orderId) ||
    !sessionToken
  ) {
    return res.status(400).json({
      error:
        'orderId and sessionToken are required',
    });
  }

  try {
    const result =
      await db.query(
        `
        SELECT
          o.*
        FROM orders o
        JOIN table_sessions ts
          ON ts.id = o.session_id
        WHERE o.id = $1
          AND ts.session_token = $2
          AND ts.status IN (
            'active',
            'closed'
          )
        LIMIT 1
        `,
        [
          orderId,
          sessionToken,
        ]
      );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Order not found',
      });
    }

    const itemsResult =
      await db.query(
        `
        SELECT
          oi.*,
          mi.name,
          mi.station
        FROM order_items oi
        LEFT JOIN menu_items mi
          ON mi.id = oi.menu_item_id
        WHERE oi.order_id = $1
        ORDER BY oi.id
        `,
        [orderId]
      );

    return res.json({
      ...result.rows[0],
      items: itemsResult.rows,
    });
  } catch (err) {
    console.error(
      'getOrderById error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to fetch order',
    });
  }
}

/**
 * Get customer bill.
 */
async function getOrderBill(
  req,
  res
) {
  const orderId =
    Number(req.params.orderId);

  const {
    sessionToken,
  } = req.query;

  if (
    !Number.isInteger(orderId) ||
    !sessionToken
  ) {
    return res.status(400).json({
      error:
        'orderId and sessionToken are required',
    });
  }

  try {
    const orderResult =
      await db.query(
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
          ON t.id = o.table_id
        JOIN restaurants r
          ON r.id = o.restaurant_id
        JOIN table_sessions ts
          ON ts.id = o.session_id
        WHERE o.id = $1
          AND ts.session_token = $2
          AND ts.status IN (
            'active',
            'closed'
          )
        LIMIT 1
        `,
        [
          orderId,
          sessionToken,
        ]
      );

    if (
      orderResult.rows.length === 0
    ) {
      return res.status(404).json({
        error: 'Order not found',
      });
    }

    const itemsResult =
      await db.query(
        `
        SELECT
          COALESCE(
            mi.name,
            'Deleted item'
          ) AS name,
          oi.quantity,
          oi.unit_price
        FROM order_items oi
        LEFT JOIN menu_items mi
          ON mi.id = oi.menu_item_id
        WHERE oi.order_id = $1
        ORDER BY oi.id
        `,
        [orderId]
      );

    return res.json({
      order:
        orderResult.rows[0],
      items:
        itemsResult.rows,
    });
  } catch (err) {
    console.error(
      'getOrderBill error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to fetch bill',
    });
  }
}

/**
 * Update overall order status.
 *
 * placed     -> accepted / cancelled
 * accepted   -> preparing / cancelled
 * preparing  -> ready / cancelled
 * ready      -> served
 */
async function updateOrderStatus(
  req,
  res
) {
  const orderId =
    Number(req.params.orderId);

  const {
    status,
  } = req.body;

  const restaurantId =
    Number(req.staff.restaurantId);

  const allowedStatuses = [
    'placed',
    'accepted',
    'preparing',
    'ready',
    'served',
    'cancelled',
  ];

  if (
    !Number.isInteger(orderId)
  ) {
    return res.status(400).json({
      error: 'Invalid order ID',
    });
  }

  if (
    !allowedStatuses.includes(status)
  ) {
    return res.status(400).json({
      error: 'Invalid order status',
    });
  }

  if (
    !Number.isInteger(
      restaurantId
    )
  ) {
    return res.status(403).json({
      error: 'Access denied',
    });
  }

  const client =
    await db.getClient();

  try {
    await client.query('BEGIN');

    // IMPORTANT:
    // Restaurant ownership is checked here.
    const existingOrderResult =
      await client.query(
        `
        SELECT
          id,
          restaurant_id,
          table_id,
          session_id,
          status
        FROM orders
        WHERE id = $1
          AND restaurant_id = $2
        FOR UPDATE
        `,
        [
          orderId,
          restaurantId,
        ]
      );

    if (
      existingOrderResult.rows.length === 0
    ) {
      await client.query(
        'ROLLBACK'
      );

      return res.status(404).json({
        error:
          'Order not found',
      });
    }

    const existingOrder =
      existingOrderResult.rows[0];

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
      await client.query(
        'ROLLBACK'
      );

      return res.status(409).json({
        error:
          `Cannot change order status from ` +
          `${existingOrder.status} to ${status}`,
      });
    }

    if (status === 'ready') {
      const unfinishedItems = await client.query(
        `
        SELECT COUNT(*)::int AS count
        FROM order_items
        WHERE order_id = $1
          AND item_status IN ('pending', 'preparing')
        `,
        [orderId]
      );

      if (Number(unfinishedItems.rows[0]?.count || 0) > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: 'Mark every dish as ready before marking the order ready.',
        });
      }
    }

    let query = `
      UPDATE orders
      SET
        status = $1,
        updated_at = NOW()
    `;

    if (
      status === 'accepted'
    ) {
      query += `,
        accepted_at = NOW()
      `;
    }

    if (
      status === 'ready'
    ) {
      query += `,
        ready_at = NOW()
      `;
    }

    if (
      status === 'served'
    ) {
      query += `,
        served_at = NOW()
      `;
    }

    query += `
      WHERE id = $2
        AND restaurant_id = $3
      RETURNING *
    `;

    const orderResult =
      await client.query(
        query,
        [
          status,
          orderId,
          restaurantId,
        ]
      );

    const updatedOrder =
      orderResult.rows[0];

    // Keep dish-level statuses aligned with the overall order.
    let servedItems = [];
    if (status === 'served') {
      const servedItemsResult = await client.query(
        `
        UPDATE order_items
        SET item_status = 'served'
        WHERE order_id = $1
          AND item_status NOT IN ('served', 'cancelled')
        RETURNING *
        `,
        [orderId]
      );
      servedItems = servedItemsResult.rows;
    }

    // -------------------------------------------------------
    // When served, close the table session.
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
        [
          existingOrder.session_id,
        ]
      );
    }

    await client.query(
      'COMMIT'
    );

    sockets.emitOrderStatusChange(
      restaurantId,
      updatedOrder
    );

    for (const item of servedItems) {
      sockets.emitItemStatusChange(restaurantId, {
        table_id: existingOrder.table_id,
        order_id: item.order_id,
        item,
      });
    }

    return res.json(
      updatedOrder
    );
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
      'updateOrderStatus error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to update order status',
    });
  } finally {
    client.release();
  }
}

/**
 * Update individual order-item status.
 */
async function updateOrderItemStatus(
  req,
  res
) {
  const orderItemId =
    Number(req.params.orderItemId);

  const {
    itemStatus,
  } = req.body;

  const restaurantId =
    Number(req.staff.restaurantId);

  const allowedStatuses = [
    'pending',
    'preparing',
    'ready',
    'served',
    'cancelled',
  ];

  if (
    !Number.isInteger(
      orderItemId
    )
  ) {
    return res.status(400).json({
      error:
        'Invalid order item ID',
    });
  }

  if (
    !allowedStatuses.includes(
      itemStatus
    )
  ) {
    return res.status(400).json({
      error:
        'Invalid item status',
    });
  }

  if (
    !Number.isInteger(
      restaurantId
    )
  ) {
    return res.status(403).json({
      error: 'Access denied',
    });
  }

  try {
    const existingItemResult =
      await db.query(
        `
        SELECT
          oi.id,
          oi.order_id,
          oi.item_status,
          o.restaurant_id,
          o.table_id,
          o.status AS order_status
        FROM order_items oi
        JOIN orders o
          ON o.id = oi.order_id
        WHERE oi.id = $1
        LIMIT 1
        `,
        [orderItemId]
      );

    if (
      existingItemResult.rows.length === 0
    ) {
      return res.status(404).json({
        error:
          'Order item not found',
      });
    }

    const existingItem =
      existingItemResult.rows[0];

    if (
      Number(
        existingItem.restaurant_id
      ) !== restaurantId
    ) {
      return res.status(403).json({
        error: 'Access denied',
      });
    }

    if (
      [
        'served',
        'cancelled',
      ].includes(
        existingItem.order_status
      )
    ) {
      return res.status(409).json({
        error:
          'Cannot update an item from a completed order',
      });
    }

    if (
      itemStatus === 'served' &&
      existingItem.order_status !== 'ready'
    ) {
      return res.status(409).json({
        error: 'A dish can only be marked served after the overall order is ready.',
      });
    }

    const allowedTransitions = {
      pending: [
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
        existingItem.item_status
      ]?.includes(itemStatus)
    ) {
      return res.status(409).json({
        error:
          `Cannot change item status from ` +
          `${existingItem.item_status} to ${itemStatus}`,
      });
    }

    const result =
      await db.query(
        `
        UPDATE order_items
        SET item_status = $1
        WHERE id = $2
          AND item_status = $3
        RETURNING *
        `,
        [
          itemStatus,
          orderItemId,
          existingItem.item_status,
        ]
      );

    if (
      result.rows.length === 0
    ) {
      return res.status(409).json({
        error:
          'Item status changed. Please refresh.',
      });
    }

    const item =
      result.rows[0];

    sockets.emitItemStatusChange(
      restaurantId,
      {
        table_id:
          existingItem.table_id,
        order_id:
          item.order_id,
        item,
      }
    );

    return res.json(item);
  } catch (err) {
    console.error(
      'updateOrderItemStatus error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to update item status',
    });
  }
}

/**
 * Restaurant analytics.
 */
async function getAnalytics(
  req,
  res
) {
  const requestedRestaurantId =
    Number(req.params.restaurantId);

  const restaurantId =
    Number(req.staff.restaurantId);

  const requestedDays =
    Number(req.query.days || 7);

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

  const allowedDays = [
    1,
    7,
    30,
  ];

  if (
    !allowedDays.includes(
      requestedDays
    )
  ) {
    return res.status(400).json({
      error:
        'days must be 1, 7 or 30',
    });
  }

  try {
    const totalsResult =
      await db.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE status <> 'cancelled') AS total_orders,

          COUNT(*) FILTER (
            WHERE payment_status = 'paid'
              AND status <> 'cancelled'
          ) AS paid_orders,

          COUNT(*) FILTER (
            WHERE payment_status = 'pending'
              AND status <> 'cancelled'
          ) AS pending_payments,

          COALESCE(
            SUM(total_amount) FILTER (
              WHERE payment_status = 'paid'
                AND status <> 'cancelled'
            ),
            0
          ) AS total_revenue,

          COALESCE(
            AVG(
              EXTRACT(
                EPOCH FROM (
                  accepted_at -
                  created_at
                )
              )
            ) FILTER (
              WHERE accepted_at IS NOT NULL
                AND status <> 'cancelled'
            ),
            0
          ) AS avg_accept_seconds,

          COALESCE(
            AVG(
              EXTRACT(
                EPOCH FROM (
                  ready_at -
                  created_at
                )
              )
            ) FILTER (
              WHERE ready_at IS NOT NULL
                AND status <> 'cancelled'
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
          requestedDays,
        ]
      );

    const byStatusResult =
      await db.query(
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
        ORDER BY status
        `,
        [
          restaurantId,
          requestedDays,
        ]
      );

    const byDayResult =
      await db.query(
        `
        SELECT
          DATE(created_at) AS day,
          COUNT(*) FILTER (WHERE status <> 'cancelled') AS count,
          COALESCE(
            SUM(total_amount) FILTER (
              WHERE payment_status = 'paid'
                AND status <> 'cancelled'
            ),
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
          requestedDays,
        ]
      );

    return res.json({
      totals:
        totalsResult.rows[0],
      byStatus:
        byStatusResult.rows,
      byDay:
        byDayResult.rows,
    });
  } catch (err) {
    console.error(
      'getAnalytics error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to fetch analytics',
    });
  }
}

/**
 * Customer cancellation.
 */
async function cancelOrder(
  req,
  res
) {
  const orderId =
    Number(req.params.orderId);

  const {
    sessionToken,
  } = req.body;

  if (
    !Number.isInteger(orderId) ||
    !sessionToken
  ) {
    return res.status(400).json({
      error:
        'orderId and sessionToken are required',
    });
  }

  try {
    const existing =
      await db.query(
        `
        SELECT
          o.*
        FROM orders o
        JOIN table_sessions ts
          ON ts.id = o.session_id
        WHERE o.id = $1
          AND ts.session_token = $2
          AND ts.status IN (
            'active',
            'closed'
          )
        LIMIT 1
        `,
        [
          orderId,
          sessionToken,
        ]
      );

    if (
      existing.rows.length === 0
    ) {
      return res.status(404).json({
        error: 'Order not found',
      });
    }

    const order =
      existing.rows[0];

    if (
      order.status !== 'placed'
    ) {
      return res.status(400).json({
        error:
          'Order can no longer be cancelled.',
      });
    }

    const result =
      await db.query(
        `
        UPDATE orders
        SET
          status = 'cancelled',
          updated_at = NOW()
        WHERE id = $1
          AND status = 'placed'
        RETURNING *
        `,
        [orderId]
      );

    if (
      result.rows.length === 0
    ) {
      return res.status(409).json({
        error:
          'Order status changed. Please refresh.',
      });
    }

    const updatedOrder =
      result.rows[0];

    sockets.emitOrderStatusChange(
      updatedOrder.restaurant_id,
      updatedOrder
    );

    return res.json(
      updatedOrder
    );
  } catch (err) {
    console.error(
      'cancelOrder error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to cancel order',
    });
  }
}

/**
 * Get pending payments.
 */
async function getPendingPayments(
  req,
  res
) {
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
    const result =
      await db.query(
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
          ON t.id = o.table_id
        WHERE o.restaurant_id = $1
          AND o.status = 'served'
          AND o.payment_status = 'pending'
        ORDER BY o.created_at ASC
        `,
        [restaurantId]
      );

    return res.json(
      result.rows
    );
  } catch (err) {
    console.error(
      'getPendingPayments error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to fetch pending payments',
    });
  }
}

/**
 * Get paid orders.
 */
async function getPaidOrders(
  req,
  res
) {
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
    const result =
      await db.query(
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
          ON t.id = o.table_id
        WHERE o.restaurant_id = $1
          AND o.payment_status = 'paid'
        ORDER BY o.paid_at DESC
        `,
        [restaurantId]
      );

    return res.json(
      result.rows
    );
  } catch (err) {
    console.error(
      'getPaidOrders error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to fetch paid orders',
    });
  }
}

/**
 * Mark an order as paid.
 */
async function markOrderPaid(
  req,
  res
) {
  const orderId =
    Number(req.params.orderId);

  const paymentMethod =
    typeof req.body.paymentMethod ===
    'string'
      ? req.body.paymentMethod
          .trim()
          .slice(0, 30)
      : '';

  const restaurantId =
    Number(req.staff.restaurantId);

  const allowedMethods = [
    'cash',
    'card',
    'upi',
  ];

  if (
    !Number.isInteger(orderId)
  ) {
    return res.status(400).json({
      error: 'Invalid order ID',
    });
  }

  if (
    !allowedMethods.includes(
      paymentMethod.toLowerCase()
    )
  ) {
    return res.status(400).json({
      error:
        'Payment method must be Cash, Card or UPI',
    });
  }

  if (
    !Number.isInteger(
      restaurantId
    )
  ) {
    return res.status(403).json({
      error: 'Access denied',
    });
  }

  try {
    const result =
      await db.query(
        `
        UPDATE orders
        SET
          payment_status = 'paid',
          payment_method = $1,
          paid_at = NOW(),
          updated_at = NOW()
        WHERE id = $2
          AND restaurant_id = $3
          AND status = 'served'
          AND payment_status = 'pending'
        RETURNING *
        `,
        [
          paymentMethod.toLowerCase(),
          orderId,
          restaurantId,
        ]
      );

    if (
      result.rows.length === 0
    ) {
      return res.status(404).json({
        error:
          'Order not found or payment has already been processed',
      });
    }

    const order =
      result.rows[0];

    sockets.emitPaymentUpdate(
      restaurantId,
      order
    );

    return res.json(order);
  } catch (err) {
    console.error(
      'markOrderPaid error:',
      err
    );

    return res.status(500).json({
      error:
        'Failed to update payment',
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
