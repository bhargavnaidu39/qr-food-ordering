import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getFullMenu,
  getCategories,
  createMenuItem,
  updateMenuItem,
  toggleAvailability,
  uploadMenuImage,
} from '../api';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  'https://qr-food-backend-d54u.onrender.com/api';

const SERVER_BASE =
  API_BASE.replace(/\/api\/?$/, '').replace(/\/$/, '');

const emptyForm = {
  name: '',
  description: '',
  price: '',
  categoryId: '',
  station: '',
  avgPrepMinutes: 10,
  imageUrl: '',
};

export default function MenuPage() {
  const { staff } = useAuth();

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState(emptyForm);
  const [editingItem, setEditingItem] = useState(null);

  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // ==========================================
  // LOAD MENU + CATEGORIES
  // ==========================================

  async function loadMenu() {
    if (!staff?.restaurantId) {
      return;
    }

    setLoading(true);

    try {
      const [menuRes, categoryRes] =
        await Promise.all([
          getFullMenu(staff.restaurantId),
          getCategories(staff.restaurantId),
        ]);

      setItems(menuRes.data);
      setCategories(categoryRes.data);
    } catch (err) {
      console.error(
        'Failed to load menu:',
        err
      );

      setError(
        err.response?.data?.error ||
          'Failed to load menu.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMenu();
  }, [staff?.restaurantId]);

  // ==========================================
  // FORM HELPERS
  // ==========================================

  function handleChange(e) {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingItem(null);
    setImageFile(null);
    setPreview('');
    setError('');
  }

  // ==========================================
  // IMAGE HANDLING
  // ==========================================

  function handleImageChange(e) {
    const file = e.target.files?.[0];

    if (!file) {
      return;
    }

    setImageFile(file);

    const objectUrl =
      URL.createObjectURL(file);

    setPreview(objectUrl);
  }

  // ==========================================
  // ADD / UPDATE MENU ITEM
  // ==========================================

  async function handleSubmit(e) {
    e.preventDefault();

    if (!staff?.restaurantId) {
      setError('Restaurant information is missing.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      let imageUrl = form.imageUrl || '';

      // Upload image if selected
      if (imageFile) {
        const formData = new FormData();

        formData.append(
          'image',
          imageFile
        );

        const uploadRes =
          await uploadMenuImage(formData);

        imageUrl =
          uploadRes.data.imageUrl || '';
      }

      const payload = {
        restaurantId:
          staff.restaurantId,

        categoryId:
          form.categoryId || null,

        name:
          form.name.trim(),

        description:
          form.description.trim(),

        price:
          parseFloat(form.price),

        station:
          form.station.trim() || null,

        avgPrepMinutes:
          parseInt(
            form.avgPrepMinutes,
            10
          ) || 10,

        imageUrl:
          imageUrl || null,
      };

      // UPDATE
      if (editingItem) {
        await updateMenuItem(
          editingItem.id,
          payload
        );
      }

      // CREATE
      else {
        await createMenuItem(payload);
      }

      resetForm();

      await loadMenu();
    } catch (err) {
      console.error(
        'Failed to save menu item:',
        err
      );

      setError(
        err.response?.data?.error ||
          'Failed to save menu item.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // EDIT MENU ITEM
  // ==========================================

  function handleEdit(item) {
    setEditingItem(item);

    setForm({
      name: item.name || '',
      description:
        item.description || '',
      price: item.price ?? '',
      categoryId:
        item.category_id ?? '',
      station:
        item.station || '',
      avgPrepMinutes:
        item.avg_prep_minutes || 10,
      imageUrl:
        item.image_url || '',
    });

    setImageFile(null);

    if (item.image_url) {
      setPreview(
        `${SERVER_BASE}${item.image_url}`
      );
    } else {
      setPreview('');
    }

    setError('');

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  // ==========================================
  // TOGGLE AVAILABILITY
  // ==========================================

  async function handleToggle(item) {
    const oldValue =
      item.is_available;

    // Optimistic UI update
    setItems((prev) =>
      prev.map((menuItem) =>
        menuItem.id === item.id
          ? {
              ...menuItem,
              is_available:
                !oldValue,
            }
          : menuItem
      )
    );

    try {
      await toggleAvailability(
        item.id
      );
    } catch (err) {
      console.error(
        'Failed to update availability:',
        err
      );

      // Restore old value
      setItems((prev) =>
        prev.map((menuItem) =>
          menuItem.id === item.id
            ? {
                ...menuItem,
                is_available:
                  oldValue,
              }
            : menuItem
        )
      );

      setError(
        err.response?.data?.error ||
          'Failed to update availability.'
      );
    }
  }

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="min-h-screen">

      {/* HEADER */}

      <div className="mb-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">

          <div>
            <h1 className="text-3xl font-bold text-gray-800">
              Menu Management
            </h1>

            <p className="text-gray-500 mt-1">
              Add, edit and manage your restaurant menu.
            </p>
          </div>

          <div className="bg-white shadow-sm rounded-xl px-5 py-3">
            <p className="text-xs text-gray-500">
              Total Items
            </p>

            <p className="text-2xl font-bold text-indigo-600">
              {items.length}
            </p>
          </div>

        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl">
          <div className="flex justify-between items-center gap-4">

            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError('')}
              className="font-bold text-red-500 hover:text-red-700"
            >
              ×
            </button>

          </div>
        </div>
      )}

      {/* FORM */}

      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 mb-8">

        <div className="flex items-center justify-between mb-6">

          <div>
            <h2 className="text-xl font-bold text-gray-800">
              {editingItem
                ? 'Edit Menu Item'
                : 'Add Menu Item'}
            </h2>

            <p className="text-sm text-gray-500 mt-1">
              {editingItem
                ? 'Update the selected menu item.'
                : 'Create a new item for your restaurant menu.'}
            </p>
          </div>

          {editingItem && (
            <button
              type="button"
              onClick={resetForm}
              className="text-sm px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200"
            >
              Cancel Edit
            </button>
          )}

        </div>

        <form onSubmit={handleSubmit}>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

            {/* NAME */}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Item Name
              </label>

              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Example: Chicken Biryani"
                required
                className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            {/* PRICE */}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Price
              </label>

              <input
                name="price"
                type="number"
                step="0.01"
                min="0"
                value={form.price}
                onChange={handleChange}
                placeholder="250"
                required
                className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            {/* CATEGORY */}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Category
              </label>

              <select
                name="categoryId"
                value={form.categoryId}
                onChange={handleChange}
                required
                className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-400"
              >
                <option value="">
                  Select Category
                </option>

                {categories.map(
                  (category) => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  )
                )}
              </select>
            </div>

            {/* DESCRIPTION */}

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>

              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Describe the food item..."
                rows="3"
                className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
              />
            </div>

            {/* STATION */}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Kitchen Station
              </label>

              <input
                name="station"
                value={form.station}
                onChange={handleChange}
                placeholder="Example: Main Kitchen"
                className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            {/* PREPARATION TIME */}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Preparation Time
              </label>

              <input
                name="avgPrepMinutes"
                type="number"
                min="1"
                value={form.avgPrepMinutes}
                onChange={handleChange}
                placeholder="10"
                className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            {/* IMAGE */}

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Food Image
              </label>

              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="w-full border border-gray-200 rounded-xl px-4 py-3"
              />
            </div>

          </div>

          {/* IMAGE PREVIEW */}

          {preview && (
            <div className="mt-5">

              <p className="text-sm font-medium text-gray-700 mb-2">
                Image Preview
              </p>

              <div className="w-full md:w-64 h-48 rounded-xl overflow-hidden border bg-gray-50">

                <img
                  src={preview}
                  alt="Menu item preview"
                  className="w-full h-full object-cover"
                />

              </div>
            </div>
          )}

          {/* SUBMIT */}

          <div className="mt-6 flex gap-3">

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md transition disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingItem
                ? 'Update Menu Item'
                : 'Add Menu Item'}
            </button>

            {editingItem && (
              <button
                type="button"
                onClick={resetForm}
                className="px-6 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold"
              >
                Cancel
              </button>
            )}

          </div>

        </form>
      </div>

      {/* MENU ITEMS */}

      <div>

        <div className="mb-5">
          <h2 className="text-2xl font-bold text-gray-800">
            Menu Items
          </h2>

          <p className="text-sm text-gray-500 mt-1">
            Manage your existing food items.
          </p>
        </div>

        {/* LOADING */}

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">

            {[1, 2, 3].map(
              (item) => (
                <div
                  key={item}
                  className="bg-white rounded-2xl shadow p-4 animate-pulse"
                >
                  <div className="h-48 bg-gray-200 rounded-xl mb-4" />

                  <div className="h-5 bg-gray-200 rounded mb-3" />

                  <div className="h-4 bg-gray-200 rounded w-2/3" />
                </div>
              )
            )}

          </div>
        )}

        {/* EMPTY */}

        {!loading &&
          items.length === 0 && (
            <div className="bg-white rounded-2xl shadow p-12 text-center">

              <div className="text-5xl mb-4">
                🍽️
              </div>

              <h3 className="text-xl font-bold text-gray-700">
                No menu items yet
              </h3>

              <p className="text-gray-500 mt-2">
                Add your first menu item using the form above.
              </p>

            </div>
          )}

        {/* CARDS */}

        {!loading &&
          items.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">

              {items.map((item) => (
                <div
                  key={item.id}
                  className={`group bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 border ${
                    item.is_available
                      ? 'border-gray-100'
                      : 'border-red-200'
                  }`}
                >

                  {/* IMAGE */}

                  <div className="relative h-52 bg-gradient-to-br from-indigo-100 to-purple-100 overflow-hidden">

                    {item.image_url ? (
                      <img
                        src={`${SERVER_BASE}${item.image_url}`}
                        alt={item.name}
                        className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                          !item.is_available
                            ? 'grayscale'
                            : ''
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="text-6xl">
                          🍽️
                        </span>
                      </div>
                    )}

                    {/* STATUS */}

                    <div className="absolute top-3 left-3">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold shadow ${
                          item.is_available
                            ? 'bg-green-500 text-white'
                            : 'bg-red-500 text-white'
                        }`}
                      >
                        {item.is_available
                          ? 'Available'
                          : 'Unavailable'}
                      </span>
                    </div>

                    {/* PRICE */}

                    <div className="absolute top-3 right-3">
                      <span className="bg-white/95 backdrop-blur px-3 py-1 rounded-full font-bold text-gray-800 shadow">
                        ₹
                        {Number(
                          item.price
                        ).toFixed(2)}
                      </span>
                    </div>

                  </div>

                  {/* CONTENT */}

                  <div className="p-5">

                    <h3 className="text-xl font-bold text-gray-800">
                      {item.name}
                    </h3>

                    {item.station && (
                      <p className="text-xs text-indigo-600 font-medium mt-1">
                        📍 {item.station}
                      </p>
                    )}

                    <p className="text-gray-500 text-sm mt-3 min-h-[40px]">
                      {item.description ||
                        'No description available.'}
                    </p>

                    {/* INFO */}

                    <div className="flex gap-3 mt-4 flex-wrap">

                      <span className="bg-gray-100 text-gray-600 text-xs px-3 py-1.5 rounded-full">
                        ⏱{' '}
                        {item.avg_prep_minutes ||
                          10}{' '}
                        min
                      </span>

                      {item.category_name && (
                        <span className="bg-indigo-50 text-indigo-600 text-xs px-3 py-1.5 rounded-full">
                          {item.category_name}
                        </span>
                      )}

                    </div>

                    {/* ACTIONS */}

                    <div className="grid grid-cols-2 gap-2 mt-5">

                      <button
                        type="button"
                        onClick={() =>
                          handleToggle(item)
                        }
                        className={`py-2 rounded-lg text-xs font-semibold transition ${
                          item.is_available
                            ? 'bg-green-50 text-green-700 hover:bg-green-100'
                            : 'bg-red-50 text-red-700 hover:bg-red-100'
                        }`}
                      >
                        {item.is_available
                          ? 'Available'
                          : 'Unavailable'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleEdit(item)
                        }
                        className="py-2 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
                      >
                        ✏️ Edit
                      </button>

                    </div>

                  </div>
                </div>
              ))}

            </div>
          )}

      </div>
    </div>
  );
}
