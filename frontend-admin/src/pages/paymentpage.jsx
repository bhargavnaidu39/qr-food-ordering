import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getPendingPayments,
  markOrderPaid,
} from '../api';

export default function PaymentsPage() {
  const { staff } = useAuth();
  const [orders, setOrders] = useState([]);

  async function loadPayments() {
    const { data } = await getPendingPayments(staff.restaurantId);
    setOrders(data);
  }

  useEffect(() => {
    loadPayments();
  }, []);

  async function handlePayment(orderId) {
    const paymentMethod = prompt(
      'Payment Method (Cash / Card / UPI)'
    );

    if (!paymentMethod) return;

    await markOrderPaid(orderId, paymentMethod);

    alert('Payment received.');

    loadPayments();
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">
        Pending Payments
      </h1>

      <table className="w-full border">
        <thead>
          <tr>
            <th>Order</th>
            <th>Table</th>
            <th>Total</th>
            <th></th>
          </tr>
        </thead>

        <tbody>
          {orders.map(order => (
            <tr key={order.id}>
              <td>#{order.id}</td>

              <td>{order.table_number}</td>

              <td>
                ₹{Number(order.total_amount).toFixed(2)}
              </td>

              <td>
                <button
                  onClick={() => handlePayment(order.id)}
                  className="bg-green-600 text-white px-3 py-2 rounded"
                >
                  Mark Paid
                </button>
              </td>
            </tr>
          ))}

          {orders.length === 0 && (
            <tr>
              <td colSpan="4">
                No pending payments.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}