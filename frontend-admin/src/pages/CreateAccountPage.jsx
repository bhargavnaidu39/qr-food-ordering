import { useState } from 'react';
import { createStaffAccount } from '../api';

export default function CreateAccountPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'kitchen',
  });

  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage(null);
    setError(null);

    if (!form.name.trim() || !form.email.trim() || !form.password) {
      setError('Please fill in all required fields.');
      return;
    }

    setSubmitting(true);

    try {
      await createStaffAccount({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });

      setMessage(
        'Account created successfully. The new staff member can now log in.'
      );

      setForm({
        name: '',
        email: '',
        password: '',
        role: form.role,
      });
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Account creation failed.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <p className="text-sm font-semibold text-purple-600">
          STAFF MANAGEMENT
        </p>

        <h1 className="text-3xl font-bold text-gray-900 mt-1">
          Create Account
        </h1>

        <p className="text-gray-500 mt-2">
          Create a kitchen, waiter, or administrator account for this restaurant.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">
              Full name
            </span>

            <input
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-100"
              placeholder="Kitchen Staff"
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">
              Email
            </span>

            <input
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-100"
              placeholder="staff@example.com"
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">
              Password
            </span>

            <input
              type="password"
              value={form.password}
              onChange={(e) => update('password', e.target.value)}
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-100"
              placeholder="At least 6 characters"
              minLength={6}
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">
              Account role
            </span>

            <select
              value={form.role}
              onChange={(e) => update('role', e.target.value)}
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-100 bg-white"
            >
              <option value="kitchen">Kitchen</option>
              <option value="waiter">Waiter</option>
              <option value="admin">Admin</option>
            </select>
          </label>
        </div>

        <div className="rounded-xl bg-blue-50 border border-blue-100 px-4 py-3 text-sm text-blue-700">
          The account is automatically linked to the restaurant of the currently
          logged-in administrator.
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {message && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 px-4 py-3 text-sm">
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full md:w-auto rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-6 py-3 text-white font-semibold shadow-lg hover:shadow-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? 'Creating account…' : 'Create Account'}
        </button>
      </form>
    </div>
  );
}