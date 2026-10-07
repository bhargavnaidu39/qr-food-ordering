const db = require('../config/db');

/**
 * Public: customer-facing menu.
 */
async function getPublicMenu(req, res) {
  const restaurantId = Number(req.params.restaurantId);

  if (!Number.isInteger(restaurantId)) {
    return res.status(400).json({
      error: 'Invalid restaurant ID',
    });
  }

  try {
    const result = await db.query(
      `
      SELECT
        mi.*,
        mc.name AS category_name
      FROM menu_items mi
      LEFT JOIN menu_categories mc
        ON mc.id = mi.category_id
      WHERE mi.restaurant_id = $1
        AND mi.is_available = TRUE
      ORDER BY
        mc.display_order,
        mi.name
      `,
      [restaurantId]
    );

    return res.json(result.rows);
  } catch (err) {
    console.error('getPublicMenu error:', err);

    return res.status(500).json({
      error: 'Failed to fetch menu',
    });
  }
}

/**
 * Staff: full menu including unavailable items.
 */
async function getFullMenu(req, res) {
  const requestedRestaurantId =
    Number(req.params.restaurantId);

  const restaurantId =
    Number(req.staff.restaurantId);

  if (
    !Number.isInteger(requestedRestaurantId) ||
    requestedRestaurantId !== restaurantId
  ) {
    return res.status(403).json({
      error: 'Access denied',
    });
  }

  try {
    const result = await db.query(
      `
      SELECT
        mi.*,
        mc.name AS category_name
      FROM menu_items mi
      LEFT JOIN menu_categories mc
        ON mc.id = mi.category_id
      WHERE mi.restaurant_id = $1
      ORDER BY
        mc.display_order,
        mi.name
      `,
      [restaurantId]
    );

    return res.json(result.rows);
  } catch (err) {
    console.error('getFullMenu error:', err);

    return res.status(500).json({
      error: 'Failed to fetch menu',
    });
  }
}

/**
 * Create menu item.
 */
async function createMenuItem(req, res) {
  const {
    categoryId,
    name,
    description,
    price,
    imageUrl,
    avgPrepMinutes,
    station,
  } = req.body;

  const restaurantId =
    Number(req.staff.restaurantId);

  if (!Number.isInteger(restaurantId)) {
    return res.status(403).json({
      error: 'Access denied',
    });
  }

  if (!name || !String(name).trim()) {
    return res.status(400).json({
      error: 'Menu item name is required',
    });
  }

  const numericPrice = Number(price);

  if (
    !Number.isFinite(numericPrice) ||
    numericPrice < 0
  ) {
    return res.status(400).json({
      error: 'Invalid price',
    });
  }

  let numericCategoryId = null;

  if (
    categoryId !== null &&
    categoryId !== undefined &&
    categoryId !== ''
  ) {
    numericCategoryId = Number(categoryId);

    if (!Number.isInteger(numericCategoryId)) {
      return res.status(400).json({
        error: 'Invalid category ID',
      });
    }
  }

  try {
    // Category must belong to the same restaurant.
    if (numericCategoryId !== null) {
      const categoryResult = await db.query(
        `
        SELECT id
        FROM menu_categories
        WHERE id = $1
          AND restaurant_id = $2
        LIMIT 1
        `,
        [
          numericCategoryId,
          restaurantId,
        ]
      );

      if (categoryResult.rows.length === 0) {
        return res.status(400).json({
          error:
            'Selected category does not belong to this restaurant',
        });
      }
    }

    const prepMinutes =
      Number(avgPrepMinutes);

    const safePrepMinutes =
      Number.isInteger(prepMinutes) &&
      prepMinutes > 0
        ? prepMinutes
        : 10;

    const result = await db.query(
      `
      INSERT INTO menu_items
        (
          restaurant_id,
          category_id,
          name,
          description,
          price,
          image_url,
          avg_prep_minutes,
          station
        )
      VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
      `,
      [
        restaurantId,
        numericCategoryId,
        String(name).trim(),
        description
          ? String(description).trim()
          : null,
        numericPrice,
        imageUrl
          ? String(imageUrl).trim()
          : null,
        safePrepMinutes,
        station
          ? String(station).trim()
          : null,
      ]
    );

    return res.status(201).json(
      result.rows[0]
    );
  } catch (err) {
    console.error(
      'createMenuItem error:',
      err
    );

    return res.status(500).json({
      error: 'Failed to create menu item',
    });
  }
}

/**
 * Toggle menu item availability.
 */
async function toggleAvailability(req, res) {
  const itemId = Number(req.params.itemId);
  const restaurantId =
    Number(req.staff.restaurantId);

  if (!Number.isInteger(itemId)) {
    return res.status(400).json({
      error: 'Invalid menu item ID',
    });
  }

  try {
    const result = await db.query(
      `
      UPDATE menu_items
      SET
        is_available = NOT is_available
      WHERE id = $1
        AND restaurant_id = $2
      RETURNING *
      `,
      [
        itemId,
        restaurantId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Item not found',
      });
    }

    return res.json(
      result.rows[0]
    );
  } catch (err) {
    console.error(
      'toggleAvailability error:',
      err
    );

    return res.status(500).json({
      error: 'Failed to toggle availability',
    });
  }
}

/**
 * Update existing menu item.
 */
async function updateMenuItem(req, res) {
  const itemId = Number(req.params.itemId);

  const {
    categoryId,
    name,
    description,
    price,
    imageUrl,
    avgPrepMinutes,
    station,
  } = req.body;

  const restaurantId =
    Number(req.staff.restaurantId);

  if (!Number.isInteger(itemId)) {
    return res.status(400).json({
      error: 'Invalid menu item ID',
    });
  }

  if (!name || !String(name).trim()) {
    return res.status(400).json({
      error: 'Menu item name is required',
    });
  }

  const numericPrice = Number(price);

  if (
    !Number.isFinite(numericPrice) ||
    numericPrice < 0
  ) {
    return res.status(400).json({
      error: 'Invalid price',
    });
  }

  let numericCategoryId = null;

  if (
    categoryId !== null &&
    categoryId !== undefined &&
    categoryId !== ''
  ) {
    numericCategoryId = Number(categoryId);

    if (!Number.isInteger(numericCategoryId)) {
      return res.status(400).json({
        error: 'Invalid category ID',
      });
    }
  }

  try {
    const existing = await db.query(
      `
      SELECT id
      FROM menu_items
      WHERE id = $1
        AND restaurant_id = $2
      LIMIT 1
      `,
      [
        itemId,
        restaurantId,
      ]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        error: 'Menu item not found',
      });
    }

    // Prevent cross-restaurant category assignment.
    if (numericCategoryId !== null) {
      const categoryResult = await db.query(
        `
        SELECT id
        FROM menu_categories
        WHERE id = $1
          AND restaurant_id = $2
        LIMIT 1
        `,
        [
          numericCategoryId,
          restaurantId,
        ]
      );

      if (categoryResult.rows.length === 0) {
        return res.status(400).json({
          error:
            'Selected category does not belong to this restaurant',
        });
      }
    }

    const prepMinutes =
      Number(avgPrepMinutes);

    const safePrepMinutes =
      Number.isInteger(prepMinutes) &&
      prepMinutes > 0
        ? prepMinutes
        : 10;

    const result = await db.query(
      `
      UPDATE menu_items
      SET
        category_id = $1,
        name = $2,
        description = $3,
        price = $4,
        image_url = $5,
        avg_prep_minutes = $6,
        station = $7
      WHERE id = $8
        AND restaurant_id = $9
      RETURNING *
      `,
      [
        numericCategoryId,
        String(name).trim(),
        description
          ? String(description).trim()
          : null,
        numericPrice,
        imageUrl
          ? String(imageUrl).trim()
          : null,
        safePrepMinutes,
        station
          ? String(station).trim()
          : null,
        itemId,
        restaurantId,
      ]
    );

    return res.json(
      result.rows[0]
    );
  } catch (err) {
    console.error(
      'updateMenuItem error:',
      err
    );

    return res.status(500).json({
      error: 'Failed to update menu item',
    });
  }
}

/**
 * Delete menu item if it has never been ordered.
 */
async function deleteMenuItem(req, res) {
  const itemId = Number(req.params.itemId);
  const restaurantId =
    Number(req.staff.restaurantId);

  if (!Number.isInteger(itemId)) {
    return res.status(400).json({
      error: 'Invalid menu item ID',
    });
  }

  try {
    const existing = await db.query(
      `
      SELECT id
      FROM menu_items
      WHERE id = $1
        AND restaurant_id = $2
      LIMIT 1
      `,
      [
        itemId,
        restaurantId,
      ]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        error: 'Menu item not found',
      });
    }

    const orderCheck = await db.query(
      `
      SELECT 1
      FROM order_items
      WHERE menu_item_id = $1
      LIMIT 1
      `,
      [itemId]
    );

    if (orderCheck.rows.length > 0) {
      return res.status(409).json({
        error:
          'This menu item cannot be deleted because it is already part of an order. Mark it unavailable instead.',
      });
    }

    const result = await db.query(
      `
      DELETE FROM menu_items
      WHERE id = $1
        AND restaurant_id = $2
      RETURNING *
      `,
      [
        itemId,
        restaurantId,
      ]
    );

    return res.json({
      message:
        'Menu item deleted successfully',
      item: result.rows[0],
    });
  } catch (err) {
    console.error(
      'deleteMenuItem error:',
      err
    );

    return res.status(500).json({
      error: 'Failed to delete menu item',
    });
  }
}

module.exports = {
  getPublicMenu,
  getFullMenu,
  createMenuItem,
  toggleAvailability,
  updateMenuItem,
  deleteMenuItem,
};
