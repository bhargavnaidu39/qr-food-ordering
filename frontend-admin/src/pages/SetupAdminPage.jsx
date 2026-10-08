import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { setupInitialAdmin } from '../api';

export default function SetupAdminPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    restaurantName: '',
    address: '',
    name: '',
    email: '',
    password: '',
    registrationSecret: '',
  });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);

    try {
      await setupInitialAdmin(form);
      navigate('/login', {
        state: { message: 'Admin account created successfully. You can now log in.' },
      });
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Initial admin setup failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-100 via-sky-100 to-purple-100 flex items-center justify-center px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white p-8"
      >
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-3xl shadow-lg">
            🍴
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mt-4">
            Initial Admin Setup
          </h1>
          <p className="text-gray-500 mt-2">
            Create the first administrator and restaurant for your system.
          </p>
        </div>

        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-3">
              Restaurant details
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                value={form.restaurantName}
                onChange={(e) => update('restaurantName', e.target.value)}
                placeholder="Restaurant name"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                required
              />
              <input
                value={form.address}
                onChange={(e) => update('address', e.target.value)}
                placeholder="Address (optional)"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-3">
              Admin account
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                placeholder="Admin full name"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                required
              />
              <input
                type="email"
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                placeholder="Admin email"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                required
              />
              <input
                type="password"
                value={form.password}
                onChange={(e) => update('password', e.target.value)}
                placeholder="Password (minimum 6 characters)"
                minLength={6}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                required
              />
              <input
                type="password"
                value={form.registrationSecret}
                onChange={(e) => update('registrationSecret', e.target.value)}
                placeholder="Staff registration secret"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                required
              />
            </div>
            <p className="text-xs text-gray-500 mt-3">
              Enter the STAFF_REGISTRATION_SECRET configured in your Render backend.
              It is sent only with this setup request and is not stored in the browser.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 px-4 py-3 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3.5 text-white font-semibold shadow-lg hover:shadow-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? 'Creating Admin account…' : 'Create Admin Account'}
          </button>

          <p className="text-center text-sm text-gray-500">
            Already created an account?{' '}
            <Link to="/login" className="text-blue-600 font-medium hover:underline">
              Go to Admin Login
            </Link>
          </p>
        </div>
      </form>
    </div>
  );
}
