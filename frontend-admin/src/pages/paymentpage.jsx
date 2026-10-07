// frontend-admin/src/pages/PaymentsPage.jsx

import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

import { useAuth } from '../context/AuthContext';

import {
  getPendingPayments,
  markOrderPaid,
} from '../api';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  'https://qr-food-backend-d54u.onrender.com';

export default function PaymentsPage() {
  const { staff } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] =
    useState(null);
  const [error, setError] = useState('');

  // ==========================================================
  // LOAD PENDING PAYMENTS
  // ==========================================================

  const loadPayments = useCallback(async () => {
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
        'Failed to load pending payments:',
        err
      );

      setError(
        err?.response?.data?.error ||
          'Failed to load pending payments.'
      );
    } finally {
      setLoading(false);
    }
  }, [staff?.restaurantId]);

  // ==========================================================
  // INITIAL LOAD + REAL-TIME PAYMENT UPDATES
  // ==========================================================

  useEffect(() => {
    if (!staff?.restaurantId) {
      return;
    }

    loadPayments();

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });

    const handleConnect = () => {
      const token =
        localStorage.getItem('adminToken');

      if (!token) {
        console.warn(
          'Admin token not found for payment socket.'
        );
        return;
      }

      socket.emit('join:admin', {
        restaurantId:
          staff.restaurantId,
        token,
      });
    };

    const handlePaymentUpdate = (
      updatedOrder
    ) => {
      if (!updatedOrder?.id) {
        return;
      }

      if (
        updatedOrder.payment_status ===
        'paid'
      ) {
        setOrders((currentOrders) =>
          currentOrders.filter(
            (order) =>
              String(order.id) !==
              String(updatedOrder.id)
          )
        );
      }
    };

    const handleSocketError = (socketError) => {
      console.error(
        'Payment socket error:',
        socketError
      );
    };

    socket.on(
      'connect',
      handleConnect
    );

    socket.on(
      'payment:updated',
      handlePaymentUpdate
    );

    socket.on(
      'socket:error',
      handleSocketError
    );

    return () => {
      socket.off(
        'connect',
        handleConnect
      );

      socket.off(
        'payment:updated',
        handlePaymentUpdate
      );

      socket.off(
        'socket:error',
        handleSocketError
      );

      socket.disconnect();
    };
  }, [
    staff?.restaurantId,
    loadPayments,
  ]);

  // ==========================================================
  // MARK PAYMENT AS PAID
  // ==========================================================

  async function handlePayment(orderId) {
    if (processingId !== null) {
      return;
    }

    const paymentMethod =
      window.prompt(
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
        'Failed to mark payment as paid:',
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

  // ==========================================================
  // UI
  // ==========================================================

  return (
    <div className="space-y-6">
      {/* HEADER */}

      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Payments
        </h1>

        <p className="text-gray-500 mt-1">
          Manage pending customer payments.
        </p>
      </div>

      {/* ERROR */}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* PAYMENTS CARD */}

      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            Pending Payments
          </h2>
        </div>

        {/* LOADING */}

        {loading ? (
          <div className="p-10 text-center text-gray-500">
            Loading payments...
          </div>
        ) : orders.length === 0 ? (
          /* EMPTY STATE */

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
          /* PAYMENT TABLE */

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px]">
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
                    Status
                  </th>

                  <th className="text-right px-6 py-4 text-sm font-semibold text-gray-600">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {orders.map((order) => {
                  const isProcessing =
                    processingId ===
                    order.id;

                  return (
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
                          order.total_amount ||
                            0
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
                            processingId !==
                            null
                          }
                          className="bg-green-600 text-white px-4 py-2 rounded-xl font-semibold hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isProcessing
                            ? 'Processing...'
                            : 'Mark Paid'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
