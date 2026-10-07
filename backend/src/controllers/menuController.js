const db = require('../config/db');

/** Public: customer-facing menu, grouped by category, available items only. */
async function getPublicMenu(req, res) {
  const { restaurantId } = req.params;
  try {
    const result = await db.query(
      `SELECT mi.*, mc.name AS category_name
       FROM menu_items mi
       LEFT JOIN menu_categories mc ON mc.id = mi.category_id
       WHERE mi.restaurant_id = $1 AND mi.is_available = TRUE
       ORDER BY mc.display_order, mi.name`,
      [restaurantId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('getPublicMenu error:', err);
    res.status(500).json({ error: 'Failed to fetch menu' });
  }
}

/** Staff: full menu including unavailable items, for admin editing. */
async function getFullMenu(req, res) {
  const requestedRestaurantId = Number(req.params.restaurantId);
  const restaurantId = Number(req.staff.restaurantId);

  if (!Number.isInteger(requestedRestaurantId) || requestedRestaurantId !== restaurantId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const result = await db.query(
      `SELECT mi.*, mc.name AS category_name
       FROM menu_items mi
       LEFT JOIN menu_categories mc ON mc.id = mi.category_id
       WHERE mi.restaurant_id = $1
       ORDER BY mc.display_order, mi.name`,
      [restaurantId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('getFullMenu error:', err);
    res.status(500).json({ error: 'Failed to fetch menu' });
  }
}

async function createMenuItem(req, res) {
  const { categoryId, name, description, price, imageUrl, avgPrepMinutes, station } = req.body;
  const restaurantId = Number(req.staff.restaurantId);
  try {
    const result = await db.query(
      `INSERT INTO menu_items
        (restaurant_id, category_id, name, description, price, image_url, avg_prep_minutes, station)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [restaurantId, categoryId, name, description, price, imageUrl, avgPrepMinutes || 10, station]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('createMenuItem error:', err);
    res.status(500).json({ error: 'Failed to create menu item' });
  }
}

/** Toggle availability — the "86 this item" action kitchens use constantly. */
async function toggleAvailability(req, res) {
  const { itemId } = req.params;
  try {
    const result = await db.query(
      `UPDATE menu_items SET is_available = NOT is_available WHERE id = $1 AND restaurant_id = $2 RETURNING *`,
      [itemId, Number(req.staff.restaurantId)]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Item not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('toggleAvailability error:', err);
    res.status(500).json({ error: 'Failed to toggle availability' });
  }
}
/** Admin: update an existing menu item. */
async function updateMenuItem(req, res) {
  const { itemId } = req.params;

  const {
    categoryId,
    name,
    description,
    price,
    imageUrl,
    avgPrepMinutes,
    station,
  } = req.body;

  try {
    // Make sure the item exists
    const existing = await db.query(
      `SELECT id
       FROM menu_items
       WHERE id = $1 AND restaurant_id = $2`,
      [itemId, Number(req.staff.restaurantId)]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        error: 'Menu item not found',
      });
    }

    const result = await db.query(
      `UPDATE menu_items
       SET
         category_id = $1,
         name = $2,
         description = $3,
         price = $4,
         image_url = $5,
         avg_prep_minutes = $6,
         station = $7
       WHERE id = $8 AND restaurant_id = $9
       RETURNING *`,
      [
        categoryId || null,
        name,
        description || null,
        price,
        imageUrl || null,
        avgPrepMinutes || 10,
        station || null,
        itemId,
        Number(req.staff.restaurantId),
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('updateMenuItem error:', err);

    res.status(500).json({
      error: 'Failed to update menu item',
    });
  }
}


/** Admin: permanently delete a menu item if it has never been ordered. */
async function deleteMenuItem(req, res) {
  const { itemId } = req.params;

  try {
    // Check whether the menu item exists
    const existing = await db.query(
      `SELECT id
       FROM menu_items
       WHERE id = $1 AND restaurant_id = $2`,
      [itemId, Number(req.staff.restaurantId)]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        error: 'Menu item not found',
      });
    }

    // Do not delete an item that appears in order history.
    const orderCheck = await db.query(
      `SELECT 1
       FROM order_items
       WHERE menu_item_id = $1
       LIMIT 1`,
      [itemId]
    );

    if (orderCheck.rows.length > 0) {
      return res.status(409).json({
        error:
          'This menu item cannot be deleted because it is already part of an order. Mark it unavailable instead.',
      });
    }

    const result = await db.query(
      `DELETE FROM menu_items
       WHERE id = $1 AND restaurant_id = $2
       RETURNING *`,
      [itemId, Number(req.staff.restaurantId)]
    );

    res.json({
      message: 'Menu item deleted successfully',
      item: result.rows[0],
    });
  } catch (err) {
    console.error('deleteMenuItem error:', err);

    res.status(500).json({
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
