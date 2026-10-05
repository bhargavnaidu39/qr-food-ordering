import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getPaidOrders } from '../api';

export default function PaidOrdersPage() {
  const { staff } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const { data } = await getPaidOrders(staff.restaurantId);
        setOrders(data);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  if (loading) {
    return <div className="p-6">Loading paid orders...</div>;
  }

  return (
    <div className="p-6">

      <h1 className="text-2xl font-bold mb-6">
        Paid Orders
      </h1>

      <div className="bg-white rounded-xl shadow">

        <table className="w-full">

          <thead className="bg-gray-100">

            <tr>
              <th className="p-3 text-left">Order</th>
              <th className="p-3 text-left">Table</th>
              <th className="p-3 text-left">Amount</th>
              <th className="p-3 text-left">Method</th>
              <th className="p-3 text-left">Paid At</th>
            </tr>

          </thead>

          <tbody>

            {orders.map(order => (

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

                <td className="p-3">
                  ₹{parseFloat(order.total_amount).toFixed(2)}
                </td>

                <td className="p-3">
                  {order.payment_method}
                </td>

                <td className="p-3">
                  {new Date(order.paid_at).toLocaleString()}
                </td>

              </tr>

            ))}

          </tbody>

        </table>

      </div>

    </div>
  );
}