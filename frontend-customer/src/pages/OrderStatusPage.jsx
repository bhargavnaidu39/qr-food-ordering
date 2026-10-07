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

export default function OrderStatusPage() {
  const {
    token,
  } = useParams();

  const navigate =
    useNavigate();

  const savedOrder =
    JSON.parse(
      localStorage.getItem(
        'activeOrder'
      ) || 'null'
    );

  const orderId =
    savedOrder?.orderId;

  const tableId =
    savedOrder?.tableId;

  const sessionToken =
    savedOrder?.sessionToken;

  const {
    orderStatus,
    itemStatuses,
  } = useOrderStatus({
    orderId,
    tableId,
    sessionToken,
  });

  const [order, setOrder] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [cancelling, setCancelling] =
    useState(false);

  const [error, setError] =
    useState('');

  // ---------------------------------------------------------
  // LOAD ORDER
  // ---------------------------------------------------------

  useEffect(() => {
    if (
      !orderId ||
      !sessionToken
    ) {
      setLoading(false);

      setError(
        'Your order session could not be found. Please scan the table QR code again.'
      );

      return;
    }

    let cancelled = false;

    async function loadOrder() {
      try {
        setLoading(true);
        setError('');

        const {
          data,
        } = await getOrder(
          orderId,
          sessionToken
        );

        if (!cancelled) {
          setOrder(data);
        }
      } catch (err) {
        console.error(
          'Failed to load order:',
          err
        );

        if (!cancelled) {
          setError(
            err.response?.data?.error ||
              'Unable to load your order.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadOrder();

    return () => {
      cancelled = true;
    };
  }, [
    orderId,
    sessionToken,
  ]);

  // ---------------------------------------------------------
  // SYNC SOCKET ORDER STATUS
  // ---------------------------------------------------------

  useEffect(() => {
    if (!orderStatus) {
      return;
    }

    setOrder((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        status: orderStatus,
      };
    });
  }, [orderStatus]);

  // ---------------------------------------------------------
  // SERVED -> BILL
  // ---------------------------------------------------------

  useEffect(() => {
    if (
      orderStatus !== 'served' ||
      !orderId ||
      !tableId ||
      !sessionToken
    ) {
      return;
    }

    const timer =
      setTimeout(() => {
        navigate(
          `/order/${token}/bill`,
          {
            replace: true,
            state: {
              orderId,
              tableId,
              sessionToken,
            },
          }
        );
      }, 800);

    return () => {
      clearTimeout(timer);
    };
  }, [
    orderStatus,
    orderId,
    tableId,
    sessionToken,
    token,
    navigate,
  ]);

  // ---------------------------------------------------------
  // CANCEL ORDER
  // ---------------------------------------------------------

  async function handleCancel() {
    if (
      !orderId ||
      !sessionToken ||
      cancelling
    ) {
      return;
    }

    try {
      setCancelling(true);

      await cancelOrder(
        orderId,
        sessionToken
      );

      setOrder((current) =>
        current
          ? {
              ...current,
              status:
                'cancelled',
            }
          : current
      );
    } catch (err) {
      console.error(
        'Cancel order error:',
        err
      );

      alert(
        err.response?.data?.error ||
          'Unable to cancel the order.'
      );
    } finally {
      setCancelling(false);
    }
  }

  // ---------------------------------------------------------
  // LOADING
  // ---------------------------------------------------------

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="text-center">
          <div className="text-4xl mb-3">
            🍽️
          </div>

          <p className="text-gray-500">
            Loading your order...
          </p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------
  // ERROR
  // ---------------------------------------------------------

  if (error || !order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-sm p-6 text-center">
          <div className="text-5xl mb-4">
            ⚠️
          </div>

          <h1 className="text-xl font-bold text-gray-900">
            Order unavailable
          </h1>

          <p className="mt-2 text-gray-500">
            {error ||
              'Unable to find your order.'}
          </p>

          <button
            type="button"
            onClick={() =>
              navigate(
                `/order/${token}`
              )
            }
            className="mt-6 w-full bg-black text-white py-3 rounded-xl font-semibold"
          >
            Back to Menu
          </button>
        </div>
      </div>
    );
  }

  const currentStatus =
    orderStatus ||
    order.status;

  const currentIndex =
    STATUS_ORDER[
      currentStatus
    ] ?? 0;

  const isCancelled =
    currentStatus ===
    'cancelled';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-xl mx-auto p-5">

        <div className="text-center mb-8">
          <p className="text-sm text-gray-500">
            Order #{order.id}
          </p>

          <h1 className="text-2xl font-bold mt-1">
            Order Status
          </h1>

          <p className="text-gray-500 mt-2">
            {isCancelled
              ? 'Your order was cancelled.'
              : 'We are preparing your order.'}
          </p>
        </div>

        {isCancelled ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center">
            <div className="text-4xl">
              ❌
            </div>

            <h2 className="mt-3 font-bold text-red-700">
              Order Cancelled
            </h2>

            <p className="mt-2 text-sm text-red-600">
              This order is no longer active.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="space-y-6">
              {STATUS_STEPS.map(
                (step, index) => {
                  const completed =
                    index <=
                    currentIndex;

                  const active =
                    index ===
                    currentIndex;

                  return (
                    <div
                      key={step.key}
                      className="flex items-center gap-4"
                    >
                      <div
                        className={`
                          w-12 h-12 rounded-full
                          flex items-center justify-center
                          text-xl shrink-0
                          ${
                            completed
                              ? 'bg-green-100'
                              : 'bg-gray-100'
                          }
                        `}
                      >
                        {step.icon}
                      </div>

                      <div>
                        <p
                          className={`
                            font-semibold
                            ${
                              active
                                ? 'text-gray-900'
                                : completed
                                ? 'text-green-700'
                                : 'text-gray-400'
                            }
                          `}
                        >
                          {step.label}
                        </p>

                        {active && (
                          <p className="text-sm text-gray-500 mt-1">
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
        )}

        {itemStatuses &&
          Object.keys(itemStatuses)
            .length > 0 && (
            <div className="mt-5 bg-white rounded-2xl shadow-sm p-5">
              <h2 className="font-bold mb-4">
                Item Status
              </h2>

              <div className="space-y-3">
                {Object.entries(
                  itemStatuses
                ).map(
                  ([
                    itemId,
                    status,
                  ]) => (
                    <div
                      key={itemId}
                      className="flex justify-between items-center border-b last:border-b-0 py-2"
                    >
                      <span className="text-sm text-gray-600">
                        Item #{itemId}
                      </span>

                      <span className="text-sm font-semibold capitalize">
                        {String(
                          status
                        ).replace(
                          /_/g,
                          ' '
                        )}
                      </span>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

        {currentStatus ===
          'placed' && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={cancelling}
            className="mt-6 w-full border border-red-200 text-red-600 bg-white py-3 rounded-xl font-semibold disabled:opacity-50"
          >
            {cancelling
              ? 'Cancelling...'
              : 'Cancel Order'}
          </button>
        )}

        <button
          type="button"
          onClick={() =>
            navigate(
              `/order/${token}`
            )
          }
          className="mt-3 w-full border bg-white py-3 rounded-xl font-semibold"
        >
          Back to Menu
        </button>

      </div>
    </div>
  );
}
