import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getPendingPayments,
  markOrderPaid,
} from '../api';
import { io } from 'socket.io-client';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  'https://qr-food-backend-d54u.onrender.com';

export default function PaymentsPage() {
  const { staff } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // ==========================================
  // LOAD PENDING PAYMENTS
  // ==========================================

  async function loadPayments() {
    if (!staff?.restaurantId) {
      return;
    }

    try {
      setLoading(true);

      const { data } = await getPendingPayments(
        staff.restaurantId
      );

      setOrders(data);
    } catch (err) {
      console.error(
        'Failed to load pending payments:',
        err
      );
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // INITIAL LOAD + SOCKET.IO
  // ==========================================

  useEffect(() => {
    if (!staff?.restaurantId) {
      return;
    }

    loadPayments();

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log(
        'Admin payment socket connected:',
        socket.id
      );

      const token =
        localStorage.getItem('adminToken');

      socket.emit('join:admin', {
        restaurantId: staff.restaurantId,
        token,
      });
    });

    socket.on(
      'payment:updated',
      (updatedOrder) => {
        if (!updatedOrder) {
          return;
        }

        if (
          updatedOrder.payment_status === 'paid'
        ) {
          setOrders((currentOrders) =>
            currentOrders.filter(
              (order) =>
                String(order.id) !==
                String(updatedOrder.id)
            )
          );
        }
      }
    );

    socket.on('socket:error', (error) => {
      console.error(
        'Admin payment socket error:',
        error
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [staff?.restaurantId]);

  // ==========================================
  // MARK PAYMENT
  // ==========================================

  async function handlePayment(orderId) {
    const paymentMethod = window.prompt(
      'Payment Method (Cash / Card / UPI)'
    );

    if (!paymentMethod?.trim()) {
      return;
    }

    try {
      await markOrderPaid(
        orderId,
        paymentMethod.trim()
      );

      window.alert('Payment received.');

      await loadPayments();
    } catch (err) {
      console.error(
        'Payment update failed:',
        err
      );

      window.alert(
        err.response?.data?.error ||
          'Failed to mark payment as paid.'
      );
    }
  }

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="p-6">
        Loading pending payments...
      </div>
    );
  }

  // ==========================================
  // UI
  // ==========================================

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">
        Pending Payments
      </h1>

      <div className="bg-white rounded-xl shadow overflow-hidden">
        <table className="w-full border-collapse">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-3 text-left">
                Order
              </th>

              <th className="p-3 text-left">
                Table
              </th>

              <th className="p-3 text-left">
                Total
              </th>

              <th className="p-3 text-left">
                Action
              </th>
            </tr>
          </thead>

          <tbody>
            {orders.map((order) => (
              <tr
                key={order.id}
                className="border-t"
              >
                <td className="p-3">
                  #{order.id}
                </td>

                <td className="p-3">
                  {order.table_number}
                </td>

                <td className="p-3 font-medium">
                  ₹
                  {Number(
                    order.total_amount
                  ).toFixed(2)}
                </td>

                <td className="p-3">
                  <button
                    type="button"
                    onClick={() =>
                      handlePayment(order.id)
                    }
                    className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg"
                  >
                    Mark Paid
                  </button>
                </td>
              </tr>
            ))}

            {orders.length === 0 && (
              <tr>
                <td
                  colSpan="4"
                  className="p-6 text-center text-gray-500"
                >
                  No pending payments.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
