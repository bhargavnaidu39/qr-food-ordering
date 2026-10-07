import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useOrderStatus } from '../hooks/useOrderStatus';
import { cancelOrder } from '../api';

const STATUS_STEPS = ['placed', 'accepted', 'preparing', 'ready', 'served'];

const STATUS_LABELS = {
  placed: 'Order placed',
  accepted: 'Kitchen accepted',
  preparing: 'Preparing your food',
  ready: 'Ready to serve',
  served: 'Served — enjoy!',
};

export default function OrderStatusPage() {
  const { token } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  // Get active order from localStorage if page was refreshed
  const savedOrder = JSON.parse(
    localStorage.getItem('activeOrder') || 'null'
  );

  const tableId = state?.tableId ?? savedOrder?.tableId;
  const orderId = state?.orderId ?? savedOrder?.orderId;
  const sessionToken = state?.sessionToken ?? savedOrder?.sessionToken;

  // Always call hooks before returning
  const { orderStatus, loading } = useOrderStatus(tableId, orderId, sessionToken);
  const [cancelling, setCancelling] = useState(false);

async function handleCancelOrder() {
  const confirmed = window.confirm(
    'Are you sure you want to cancel this order?'
  );

  if (!confirmed) return;

  try {
    setCancelling(true);

    await cancelOrder(orderId, sessionToken);

    localStorage.removeItem('activeOrder');

    alert('Order cancelled successfully.');

    navigate(`/order/${token}`);
  } catch (err) {
    alert(
      err?.response?.data?.error ||
      'Unable to cancel order.'
    );
  } finally {
    setCancelling(false);
  }
}

  useEffect(() => {
    if (orderStatus === 'served') {
      const timer = setTimeout(() => {
        localStorage.removeItem('activeOrder');
        navigate(`/order/${token}/bill`, {
  state: {
    orderId,
    tableId,
    sessionToken,
  }
});
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [orderStatus, navigate, token]);

  if (!tableId || !orderId) {
    return (
      <div className="p-6 text-center text-gray-500">
        <h2 className="text-xl font-semibold">No Active Order</h2>

        <p className="mt-2">
          There is no active order to track.
        </p>

        <button
          onClick={() => navigate(`/order/${token}`)}
          className="mt-6 bg-black text-white px-4 py-2 rounded"
        >
          Back to Menu
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6 text-center">
        <h2 className="text-xl font-semibold">
          Loading your order...
        </h2>
      </div>
    );
  }

  if (orderStatus === 'cancelled') {
    localStorage.removeItem('activeOrder');

    return (
      <div className="p-6 text-center">
        <h2 className="text-2xl font-bold text-red-600">
          Order Cancelled
        </h2>

        <p className="mt-3">
          Your order has been cancelled.
        </p>

        <button
          onClick={() => navigate(`/order/${token}`)}
          className="mt-6 bg-black text-white px-4 py-2 rounded"
        >
          Back to Menu
        </button>
      </div>
    );
  }

  const currentIndex = STATUS_STEPS.indexOf(orderStatus || 'placed');

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-8">
        Order #{orderId}
      </h1>

      <div className="space-y-4">
        {STATUS_STEPS.map((step, index) => {
          const completed = index <= currentIndex;

          return (
            <div
              key={step}
              className="flex items-center gap-3"
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center ${
                  completed
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-300'
                }`}
              >
                {completed ? '✓' : ''}
              </div>

              <span
                className={
                  completed
                    ? 'font-semibold'
                    : 'text-gray-500'
                }
              >
                {STATUS_LABELS[step]}
              </span>
            </div>
          );
        })}
      </div>

      {orderStatus === 'served' && (
        <div className="mt-10 text-center">
          <h2 className="text-3xl font-bold text-green-600">
            🎉 Thank You!
          </h2>

          <p className="mt-3">
            Your order has been served.
          </p>

          <p className="mt-2">
            Redirecting to the menu in 5 seconds...
          </p>
        </div>
      )}

     {orderStatus !== 'served' && (
  <>
    <p className="mt-8 text-sm text-gray-500">
      This page updates automatically.
    </p>

    {orderStatus === 'placed' && (
      <button
        onClick={handleCancelOrder}
        disabled={cancelling}
        className="mt-6 w-full bg-red-600 text-white py-3 rounded-lg hover:bg-red-700 disabled:opacity-50"
      >
        {cancelling
          ? 'Cancelling...'
          : 'Cancel Order'}
      </button>
    )}
  </>
)}
    </div>
  );
}