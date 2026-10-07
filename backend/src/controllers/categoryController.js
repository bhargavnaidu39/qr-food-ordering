const db = require('../config/db');

/**
 * Get all categories for a restaurant
 */
async function getCategories(req, res) {
  const requestedRestaurantId = Number(req.params.restaurantId);
  const restaurantId = Number(req.staff.restaurantId);

  if (!Number.isInteger(requestedRestaurantId) || requestedRestaurantId !== restaurantId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const result = await db.query(
      `SELECT id, restaurant_id, name, display_order
       FROM menu_categories
       WHERE restaurant_id = $1
       ORDER BY display_order ASC, name ASC`,
      [restaurantId]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('getCategories error:', err);

    res.status(500).json({
      error: 'Failed to fetch categories',
    });
  }
}

/**
 * Create a new category
 */
async function createCategory(req, res) {
  const { name, displayOrder } = req.body;
  const restaurantId = Number(req.staff.restaurantId);

  if (!restaurantId || !name || !name.trim()) {
    return res.status(400).json({
      error: 'restaurantId and category name are required',
    });
  }

  try {
    const result = await db.query(
      `INSERT INTO menu_categories
        (restaurant_id, name, display_order)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [
        restaurantId,
        name.trim(),
        displayOrder || 1,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('createCategory error:', err);

    res.status(500).json({
      error: 'Failed to create category',
    });
  }
}

/**
 * Update an existing category
 */
async function updateCategory(req, res) {
  const { categoryId } = req.params;
  const { name, displayOrder } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({
      error: 'Category name is required',
    });
  }

  try {
    const result = await db.query(
      `UPDATE menu_categories
       SET name = $1,
           display_order = $2
       WHERE id = $3 AND restaurant_id = $4
       RETURNING *`,
      [
        name.trim(),
        displayOrder || 1,
        categoryId,
        Number(req.staff.restaurantId),
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Category not found',
      });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('updateCategory error:', err);

    res.status(500).json({
      error: 'Failed to update category',
    });
  }
}

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
};