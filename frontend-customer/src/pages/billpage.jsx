import { useEffect, useState } from 'react';
import {
  useNavigate,
  useParams,
  useLocation,
} from 'react-router-dom';

import { io } from 'socket.io-client';

import { getOrderBill } from '../api';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  'https://qr-food-backend-d54u.onrender.com';

export default function BillPage() {
  const { token } = useParams();

  const navigate = useNavigate();

  const { state } = useLocation();

  const savedOrder = JSON.parse(
    localStorage.getItem('activeOrder') || 'null'
  );

  const orderId =
    state?.orderId ??
    savedOrder?.orderId;

  const tableId =
    state?.tableId ??
    savedOrder?.tableId;

  const sessionToken =
    state?.sessionToken ??
    savedOrder?.sessionToken;

  const [bill, setBill] = useState(null);

  const [loading, setLoading] = useState(true);

  // ==========================================
  // LOAD BILL
  // ==========================================

  useEffect(() => {
    if (!orderId || !sessionToken) {
      setLoading(false);
      return;
    }

    async function loadBill() {
      try {
        const { data } =
          await getOrderBill(
            orderId,
            sessionToken
          );

        setBill(data);
      } catch (err) {
        console.error(
          'Failed to load bill:',
          err
        );
      } finally {
        setLoading(false);
      }
    }

    loadBill();
  }, [orderId, sessionToken]);

  // ==========================================
  // REAL-TIME PAYMENT UPDATE
  // ==========================================

  useEffect(() => {
    if (
      !tableId ||
      !orderId ||
      !sessionToken
    ) {
      return;
    }

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log(
        'Bill socket connected:',
        socket.id
      );

      socket.emit('join:table', {
        tableId,
        sessionToken,
      });
    });

    socket.on(
      'payment:updated',
      (updatedOrder) => {
        if (!updatedOrder) {
          return;
        }

        if (
          String(updatedOrder.id) !==
          String(orderId)
        ) {
          return;
        }

        setBill((previous) => {
          if (!previous) {
            return previous;
          }

          return {
            ...previous,

            order: {
              ...previous.order,

              payment_status:
                updatedOrder.payment_status,

              payment_method:
                updatedOrder.payment_method,

              paid_at:
                updatedOrder.paid_at,
            },
          };
        });
      }
    );

    socket.on('socket:error', (error) => {
      console.error(
        'Bill socket error:',
        error
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [
    tableId,
    orderId,
    sessionToken,
  ]);

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="p-6 text-center">
        Loading bill...
      </div>
    );
  }

  // ==========================================
  // ERROR
  // ==========================================

  if (!bill) {
    return (
      <div className="p-6 text-center">
        <h2 className="text-xl font-semibold">
          Unable to load bill
        </h2>

        <p className="text-gray-500 mt-2">
          Please return to the menu and try again.
        </p>

        <button
          type="button"
          onClick={() =>
            navigate(`/order/${token}`)
          }
          className="mt-5 bg-black text-white px-5 py-3 rounded-xl"
        >
          Back to Menu
        </button>
      </div>
    );
  }

  const paymentPaid =
    bill.order.payment_status === 'paid';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-xl mx-auto p-6">

        {/* RESTAURANT */}

        <div className="text-center">
          <h1 className="text-3xl font-bold">
            {bill.order.restaurant_name}
          </h1>

          <p className="text-gray-500 mt-2">
            Table {bill.order.table_number}
          </p>

          <p className="text-gray-500">
            Order #{bill.order.id}
          </p>
        </div>

        {/* BILL */}

        <div className="bg-white rounded-2xl shadow-sm p-5 mt-6">
          {bill.items.map((item, index) => (
            <div
              key={`${item.name}-${index}`}
              className="flex justify-between py-3 border-b last:border-b-0"
            >
              <div>
                <p className="font-medium">
                  {item.name}
                </p>

                <p className="text-sm text-gray-500">
                  × {item.quantity}
                </p>
              </div>

              <div className="font-medium">
                ₹
                {(
                  Number(item.unit_price) *
                  Number(item.quantity)
                ).toFixed(2)}
              </div>
            </div>
          ))}

          <div className="flex justify-between text-xl font-bold pt-5">
            <span>
              Total
            </span>

            <span>
              ₹
              {Number(
                bill.order.total_amount
              ).toFixed(2)}
            </span>
          </div>
        </div>

        {/* PAYMENT STATUS */}

        <div
          className={`mt-5 rounded-2xl p-5 border ${
            paymentPaid
              ? 'bg-green-50 border-green-200'
              : 'bg-orange-50 border-orange-200'
          }`}
        >
          <div className="flex justify-between items-center">
            <span className="font-semibold">
              Payment Status
            </span>

            <span
              className={`font-bold ${
                paymentPaid
                  ? 'text-green-600'
                  : 'text-orange-600'
              }`}
            >
              {paymentPaid
                ? '✓ PAID'
                : 'PENDING'}
            </span>
          </div>

          {!paymentPaid && (
            <p className="text-sm text-orange-700 mt-3">
              Please wait while the restaurant
              processes your payment.
            </p>
          )}

          {paymentPaid && (
            <div className="mt-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600">
                  Payment Method
                </span>

                <span className="font-medium">
                  {bill.order.payment_method ||
                    '-'}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-600">
                  Paid At
                </span>

                <span className="font-medium text-sm text-right">
                  {bill.order.paid_at
                    ? new Date(
                        bill.order.paid_at
                      ).toLocaleString()
                    : '-'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* PRINT */}

        <button
          type="button"
          onClick={() => window.print()}
          className="mt-6 w-full bg-black text-white py-3 rounded-xl font-semibold"
        >
          Print / Save Bill
        </button>

        {/* BACK */}

        <button
          type="button"
          onClick={() =>
            navigate(`/order/${token}`)
          }
          className="mt-3 w-full border bg-white py-3 rounded-xl font-semibold"
        >
          Back to Menu
        </button>

      </div>
    </div>
  );
}
