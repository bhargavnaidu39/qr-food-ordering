import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

import {
  getCategories,
  createCategory,
  updateCategory,
} from '../api';

export default function CategoriesPage() {
  const { staff } = useAuth();

  const [categories, setCategories] =
    useState([]);

  const [name, setName] = useState('');
  const [displayOrder, setDisplayOrder] =
    useState(1);

  const [editingId, setEditingId] =
    useState(null);
  const [editingName, setEditingName] =
    useState('');
  const [editingOrder, setEditingOrder] =
    useState(1);

  const [loading, setLoading] =
    useState(true);
  const [saving, setSaving] =
    useState(false);
  const [error, setError] =
    useState('');

  // --------------------------------------------------
  // LOAD CATEGORIES
  // --------------------------------------------------

  async function loadCategories() {
    if (!staff?.restaurantId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const { data } = await getCategories(
        staff.restaurantId
      );

      setCategories(
        Array.isArray(data) ? data : []
      );
    } catch (err) {
      console.error(
        'Failed to load categories:',
        err
      );

      setError(
        err?.response?.data?.error ||
          'Failed to load categories.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCategories();
  }, [staff?.restaurantId]);

  // --------------------------------------------------
  // CREATE CATEGORY
  // --------------------------------------------------

  async function handleCreate(event) {
    event.preventDefault();

    const trimmedName = name.trim();
    const order = Number(displayOrder);

    if (!trimmedName) {
      setError(
        'Please enter a category name.'
      );
      return;
    }

    if (!Number.isInteger(order) || order < 1) {
      setError(
        'Display order must be a positive number.'
      );
      return;
    }

    try {
      setSaving(true);
      setError('');

      await createCategory({
        restaurantId:
          staff.restaurantId,
        name: trimmedName,
        displayOrder: order,
      });

      setName('');

      setDisplayOrder(
        categories.length + 2
      );

      await loadCategories();
    } catch (err) {
      console.error(
        'Failed to create category:',
        err
      );

      setError(
        err?.response?.data?.error ||
          'Failed to create category.'
      );
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // START EDITING
  // --------------------------------------------------

  function startEditing(category) {
    setEditingId(category.id);
    setEditingName(category.name || '');
    setEditingOrder(
      category.display_order || 1
    );
    setError('');
  }

  // --------------------------------------------------
  // CANCEL EDITING
  // --------------------------------------------------

  function cancelEditing() {
    setEditingId(null);
    setEditingName('');
    setEditingOrder(1);
  }

  // --------------------------------------------------
  // UPDATE CATEGORY
  // --------------------------------------------------

  async function handleUpdate(categoryId) {
    const trimmedName =
      editingName.trim();

    const order = Number(editingOrder);

    if (!trimmedName) {
      setError(
        'Please enter a category name.'
      );
      return;
    }

    if (!Number.isInteger(order) || order < 1) {
      setError(
        'Display order must be a positive number.'
      );
      return;
    }

    try {
      setSaving(true);
      setError('');

      await updateCategory(categoryId, {
        name: trimmedName,
        displayOrder: order,
      });

      cancelEditing();

      await loadCategories();
    } catch (err) {
      console.error(
        'Failed to update category:',
        err
      );

      setError(
        err?.response?.data?.error ||
          'Failed to update category.'
      );
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="space-y-8">
      {/* HEADER */}

      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Menu Categories
        </h1>

        <p className="text-gray-500 mt-1">
          Create and organize categories
          for your restaurant menu.
        </p>
      </div>

      {/* ERROR */}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl">
          {error}
        </div>
      )}

      {/* ADD CATEGORY */}

      <div className="bg-white rounded-2xl shadow-sm border p-6">
        <h2 className="text-xl font-semibold mb-5">
          Add Category
        </h2>

        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <input
            type="text"
            placeholder="Category name"
            value={name}
            onChange={(event) =>
              setName(event.target.value)
            }
            className="border rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-black"
            required
          />

          <input
            type="number"
            min="1"
            placeholder="Display order"
            value={displayOrder}
            onChange={(event) =>
              setDisplayOrder(
                event.target.value
              )
            }
            className="border rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-black"
          />

          <button
            type="submit"
            disabled={
              saving ||
              !staff?.restaurantId
            }
            className="bg-black text-white rounded-xl px-5 py-3 hover:bg-gray-800 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving
              ? 'Saving...'
              : 'Add Category'}
          </button>
        </form>
      </div>

      {/* CATEGORIES */}

      <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
        <div className="px-6 py-5 border-b">
          <h2 className="text-xl font-semibold">
            Categories
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-500">
            Loading categories...
          </div>
        ) : categories.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No categories found.
          </div>
        ) : (
          <div className="divide-y">
            {categories.map(
              (category) => (
                <div
                  key={category.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50 transition"
                >
                  {/* EDIT MODE */}

                  {editingId ===
                  category.id ? (
                    <div className="flex flex-1 flex-col md:flex-row gap-3">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(
                          event
                        ) =>
                          setEditingName(
                            event.target
                              .value
                          )
                        }
                        className="border rounded-lg px-3 py-2"
                      />

                      <input
                        type="number"
                        min="1"
                        value={
                          editingOrder
                        }
                        onChange={(
                          event
                        ) =>
                          setEditingOrder(
                            event.target
                              .value
                          )
                        }
                        className="border rounded-lg px-3 py-2 w-32"
                      />
                    </div>
                  ) : (
                    /* DISPLAY MODE */

                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                        {
                          category.display_order
                        }
                      </div>

                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {category.name}
                        </h3>

                        <p className="text-sm text-gray-500">
                          Display order:{' '}
                          {
                            category.display_order
                          }
                        </p>
                      </div>
                    </div>
                  )}

                  {/* ACTIONS */}

                  <div className="flex gap-2">
                    {editingId ===
                    category.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdate(
                              category.id
                            )
                          }
                          disabled={saving}
                          className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
                        >
                          {saving
                            ? 'Saving...'
                            : 'Save'}
                        </button>

                        <button
                          type="button"
                          onClick={
                            cancelEditing
                          }
                          disabled={saving}
                          className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          startEditing(
                            category
                          )
                        }
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
