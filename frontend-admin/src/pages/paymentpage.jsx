// frontend-admin/src/pages/paymentpage.jsx

import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

import {
  getPendingPayments,
  markOrderPaid,
} from '../api';

export default function PaymentsPage() {
  const { staff } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] =
    useState(null);
  const [error, setError] = useState('');

  async function loadPayments() {
    if (!staff?.restaurantId) {
      setOrders([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const { data } =
        await getPendingPayments(
          staff.restaurantId
        );

      setOrders(
        Array.isArray(data) ? data : []
      );
    } catch (err) {
      console.error(
        'Failed to load payments:',
        err
      );

      setError(
        err?.response?.data?.error ||
          'Failed to load pending payments.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPayments();
  }, [staff?.restaurantId]);

  async function handlePayment(orderId) {
    const paymentMethod = window.prompt(
      'Payment Method (Cash / Card / UPI)'
    );

    if (!paymentMethod?.trim()) {
      return;
    }

    try {
      setProcessingId(orderId);
      setError('');

      await markOrderPaid(
        orderId,
        paymentMethod.trim()
      );

      await loadPayments();
    } catch (err) {
      console.error(
        'Failed to mark payment:',
        err
      );

      setError(
        err?.response?.data?.error ||
          'Failed to update payment status.'
      );
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Payments
        </h1>

        <p className="text-gray-500 mt-1">
          Manage pending customer payments.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Payments Card */}
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            Pending Payments
          </h2>
        </div>

        {loading ? (
          <div className="p-10 text-center text-gray-500">
            Loading payments...
          </div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center">
            <div className="text-5xl mb-4">
              ✓
            </div>

            <h3 className="text-lg font-semibold text-gray-900">
              No pending payments
            </h3>

            <p className="text-gray-500 mt-1">
              All payments have been processed.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px]">
              <thead>
                <tr className="bg-gray-50 border-b">
                  <th className="text-left px-6 py-4 text-sm font-semibold text-gray-600">
                    Order
                  </th>

                  <th className="text-left px-6 py-4 text-sm font-semibold text-gray-600">
                    Table
                  </th>

                  <th className="text-left px-6 py-4 text-sm font-semibold text-gray-600">
                    Total
                  </th>

                  <th className="text-left px-6 py-4 text-sm font-semibold text-gray-600">
                    Payment Status
                  </th>

                  <th className="text-right px-6 py-4 text-sm font-semibold text-gray-600">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-gray-50 transition"
                  >
                    <td className="px-6 py-4 font-semibold text-gray-900">
                      #{order.id}
                    </td>

                    <td className="px-6 py-4 text-gray-600">
                      {order.table_number ??
                        '—'}
                    </td>

                    <td className="px-6 py-4 font-semibold text-gray-900">
                      ₹
                      {Number(
                        order.total_amount || 0
                      ).toFixed(2)}
                    </td>

                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-700">
                        Pending
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          handlePayment(
                            order.id
                          )
                        }
                        disabled={
                          processingId ===
                          order.id
                        }
                        className="bg-green-600 text-white px-4 py-2 rounded-xl font-semibold hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {processingId ===
                        order.id
                          ? 'Processing...'
                          : 'Mark Paid'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
