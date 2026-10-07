import { useEffect, useState } from 'react';
import {
  useNavigate,
  useParams,
} from 'react-router-dom';

import {
  cancelOrder,
  getOrder,
} from '../api';

import useOrderStatus from '../hooks/useOrderStatus';

const STATUS_STEPS = [
  {
    key: 'placed',
    label: 'Order Placed',
    icon: '📝',
  },
  {
    key: 'accepted',
    label: 'Order Accepted',
    icon: '✓',
  },
  {
    key: 'preparing',
    label: 'Preparing',
    icon: '👨‍🍳',
  },
  {
    key: 'ready',
    label: 'Ready',
    icon: '🍽️',
  },
  {
    key: 'served',
    label: 'Served',
    icon: '✅',
  },
];

const STATUS_ORDER = {
  placed: 0,
  accepted: 1,
  preparing: 2,
  ready: 3,
  served: 4,
};

const normalizeStatus = (status) => {
  if (!status) {
    return 'placed';
  }

  return String(status).toLowerCase();
};

export default function OrderStatusPage() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const savedOrder = JSON.parse(
    localStorage.getItem('activeOrder') || 'null'
  );

  const orderId = savedOrder?.orderId;
  const tableId = savedOrder?.tableId;
  const sessionToken = savedOrder?.sessionToken;

  const {
    orderStatus,
    itemStatuses,
  } = useOrderStatus({
    orderId,
    tableId,
    sessionToken,
  });

  useEffect(() => {
    if (!orderId || !sessionToken) {
      setError('Order information is missing.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadOrder = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await getOrder(
          orderId,
          sessionToken
        );

        if (cancelled) {
          return;
        }

        const data = response?.data || response;

        setOrder(data);

        if (data?.status) {
          localStorage.setItem(
            'activeOrder',
            JSON.stringify({
              ...savedOrder,
              status: data.status,
            })
          );
        }
      } catch (err) {
        if (!cancelled) {
          console.error(
            'Failed to load order:',
            err
          );

          setError(
            err?.response?.data?.error ||
              'Unable to load your order.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadOrder();

    return () => {
      cancelled = true;
    };
  }, [orderId, sessionToken]);

  useEffect(() => {
    if (!orderStatus) {
      return;
    }

    setOrder((previous) => {
      if (!previous) {
        return previous;
      }

      return {
        ...previous,
        status: orderStatus,
      };
    });

    const currentSavedOrder = JSON.parse(
      localStorage.getItem('activeOrder') || 'null'
    );

    if (currentSavedOrder) {
      localStorage.setItem(
        'activeOrder',
        JSON.stringify({
          ...currentSavedOrder,
          status: orderStatus,
        })
      );
    }

    if (orderStatus === 'served' && token) {
      navigate(`/order/${token}/bill`);
    }
  }, [orderStatus, token, navigate]);

  const handleCancelOrder = async () => {
    if (!orderId || !sessionToken || cancelling) {
      return;
    }

    const currentStatus = normalizeStatus(
      order?.status || orderStatus
    );

    if (
      currentStatus !== 'placed' &&
      currentStatus !== 'pending'
    ) {
      return;
    }

    try {
      setCancelling(true);
      setError('');

      const response = await cancelOrder(
        orderId,
        sessionToken
      );

      const data = response?.data || response;

      setOrder((previous) => ({
        ...previous,
        ...(data || {}),
        status: 'cancelled',
      }));

      const currentSavedOrder = JSON.parse(
        localStorage.getItem('activeOrder') || 'null'
      );

      if (currentSavedOrder) {
        localStorage.setItem(
          'activeOrder',
          JSON.stringify({
            ...currentSavedOrder,
            status: 'cancelled',
          })
        );
      }
    } catch (err) {
      console.error(
        'Failed to cancel order:',
        err
      );

      setError(
        err?.response?.data?.error ||
          'Unable to cancel the order.'
      );
    } finally {
      setCancelling(false);
    }
  };

  const currentStatus = normalizeStatus(
    order?.status || orderStatus
  );

  const currentStep =
    STATUS_ORDER[currentStatus] ?? 0;

  const isCancelled =
    currentStatus === 'cancelled';

  const canCancel =
    currentStatus === 'placed' ||
    currentStatus === 'pending';

  const items =
    Array.isArray(order?.items)
      ? order.items
      : Array.isArray(order?.order_items)
        ? order.order_items
        : [];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="text-center">
          <div className="text-4xl mb-3">
            🍽️
          </div>

          <p className="text-gray-600">
            Loading your order...
          </p>
        </div>
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-sm p-6 text-center">
          <div className="text-4xl mb-3">
            ⚠️
          </div>

          <h1 className="text-xl font-semibold text-gray-900">
            Unable to load order
          </h1>

          <p className="text-gray-600 mt-2">
            {error}
          </p>

          <button
            type="button"
            onClick={() =>
              window.location.reload()
            }
            className="mt-5 px-5 py-2.5 rounded-xl bg-black text-white font-medium"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-sm p-5 mb-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-gray-500">
                Order
              </p>

              <h1 className="text-2xl font-bold text-gray-900">
                #{order?.id || orderId}
              </h1>
            </div>

            <div className="text-right">
              <p className="text-sm text-gray-500">
                Status
              </p>

              <p className="font-semibold capitalize text-gray-900">
                {currentStatus}
              </p>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-5">
            {error}
          </div>
        )}

        {/* Cancelled */}
        {isCancelled ? (
          <div className="bg-white rounded-2xl shadow-sm p-6 text-center mb-5">
            <div className="text-5xl mb-3">
              ❌
            </div>

            <h2 className="text-xl font-bold text-gray-900">
              Order Cancelled
            </h2>

            <p className="text-gray-600 mt-2">
              Your order has been cancelled.
            </p>
          </div>
        ) : (
          <>
            {/* Status Progress */}
            <div className="bg-white rounded-2xl shadow-sm p-5 mb-5">
              <h2 className="text-lg font-bold text-gray-900 mb-6">
                Order Status
              </h2>

              <div className="space-y-5">
                {STATUS_STEPS.map(
                  (step, index) => {
                    const completed =
                      index <= currentStep;

                    return (
                      <div
                        key={step.key}
                        className="flex items-center gap-4"
                      >
                        <div
                          className={`w-11 h-11 rounded-full flex items-center justify-center text-lg ${
                            completed
                              ? 'bg-green-100'
                              : 'bg-gray-100'
                          }`}
                        >
                          {step.icon}
                        </div>

                        <div>
                          <p
                            className={`font-semibold ${
                              completed
                                ? 'text-gray-900'
                                : 'text-gray-400'
                            }`}
                          >
                            {step.label}
                          </p>

                          {completed &&
                            index ===
                              currentStep && (
                              <p className="text-sm text-gray-500">
                                Current status
                              </p>
                            )}
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            </div>

            {/* Order Items */}
            {items.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm p-5 mb-5">
                <h2 className="text-lg font-bold text-gray-900 mb-4">
                  Your Items
                </h2>

                <div className="space-y-3">
                  {items.map((item) => {
                    const itemId =
                      item.id ||
                      item.order_item_id;

                    const status =
                      itemStatuses[itemId] ||
                      item.item_status ||
                      item.status ||
                      'pending';

                    return (
                      <div
                        key={itemId}
                        className="flex items-center justify-between gap-4 border-b border-gray-100 pb-3 last:border-0 last:pb-0"
                      >
                        <div>
                          <p className="font-medium text-gray-900">
                            {item.name ||
                              item.item_name ||
                              'Item'}
                          </p>

                          <p className="text-sm text-gray-500">
                            Qty:{' '}
                            {item.quantity || 1}
                          </p>
                        </div>

                        <span className="text-sm font-medium capitalize text-gray-600">
                          {status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Cancel */}
            {canCancel && (
              <div className="bg-white rounded-2xl shadow-sm p-5 mb-5">
                <button
                  type="button"
                  onClick={handleCancelOrder}
                  disabled={cancelling}
                  className="w-full py-3 rounded-xl border border-red-200 text-red-600 font-semibold hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {cancelling
                    ? 'Cancelling...'
                    : 'Cancel Order'}
                </button>
              </div>
            )}
          </>
        )}

        {/* Bill */}
        {currentStatus === 'served' && (
          <button
            type="button"
            onClick={() =>
              navigate(`/order/${token}/bill`)
            }
            className="w-full py-3.5 rounded-xl bg-black text-white font-semibold"
          >
            View Bill
          </button>
        )}
      </div>
    </div>
  );
}
