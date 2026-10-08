import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

import { useAuth } from '../context/AuthContext';
import { useKitchenOrders } from '../hooks/useKitchenOrders';
import OrderCard from '../components/OrderCard';
import api from '../api';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  'https://qr-food-backend-d54u.onrender.com';

export default function DashboardPage() {
  const { staff, logout } = useAuth();

  const isKitchen = staff?.role === 'kitchen';
  const isWaiter = staff?.role === 'waiter';

  const {
    orders,
    connected,
  } = useKitchenOrders(
    isKitchen ? staff?.restaurantId : null
  );

  const [waiterRequests, setWaiterRequests] =
    useState([]);

  const [loadingRequests, setLoadingRequests] =
    useState(true);

  const [requestError, setRequestError] =
    useState('');

  const [processingRequestId, setProcessingRequestId] =
    useState(null);

  // --------------------------------------------------
  // LOAD WAITER REQUESTS
  // --------------------------------------------------

  const fetchWaiterRequests = async () => {
    if (!staff?.restaurantId) return;

    try {
      setLoadingRequests(true);

      const response = await api.get(
        `/waiter-requests/restaurant/${staff.restaurantId}`
      );

      const data = response.data;

      const requests = Array.isArray(data)
        ? data
        : data?.requests || [];

      setWaiterRequests(
        requests.filter(
          (request) =>
            request.status === 'pending' ||
            request.status === 'accepted'
        )
      );

      setRequestError('');
    } catch (error) {
      console.error(
        'Waiter request error:',
        error
      );

      setRequestError(
        error.response?.data?.error ||
          'Unable to load waiter requests.'
      );
    } finally {
      setLoadingRequests(false);
    }
  };

  // --------------------------------------------------
  // UPDATE WAITER REQUEST STATUS
  // --------------------------------------------------

  const updateWaiterStatus = async (
    requestId,
    status
  ) => {
    try {
      setProcessingRequestId(requestId);

      const response = await api.patch(
        `/waiter-requests/${requestId}/status`,
        {
          status,
        }
      );

      const updatedRequest = response.data;

      if (
        status === 'pending' ||
        status === 'accepted'
      ) {
        setWaiterRequests((prev) =>
          prev.map((request) =>
            request.id === requestId
              ? updatedRequest
              : request
          )
        );
      } else {
        setWaiterRequests((prev) =>
          prev.filter(
            (request) =>
              request.id !== requestId
          )
        );
      }
    } catch (error) {
      console.error(
        'Waiter status error:',
        error
      );

      alert(
        error.response?.data?.error ||
          error.message ||
          'Failed to update waiter request.'
      );
    } finally {
      setProcessingRequestId(null);
    }
  };

  // --------------------------------------------------
  // WAITER ACTIONS
  // --------------------------------------------------

  const handleAcceptWaiter = (requestId) => {
    updateWaiterStatus(
      requestId,
      'accepted'
    );
  };

  const handleRejectWaiter = (requestId) => {
    updateWaiterStatus(
      requestId,
      'rejected'
    );
  };

  const handleCompleteWaiter = (requestId) => {
    updateWaiterStatus(
      requestId,
      'completed'
    );
  };

  // --------------------------------------------------
  // INITIAL WAITER REQUEST LOAD
  //
  // Socket connection for kitchen orders is already
  // handled by useKitchenOrders().
  // --------------------------------------------------

  useEffect(() => {
    if (!isWaiter || !staff?.restaurantId) {
      return;
    }

    fetchWaiterRequests();

    const interval = window.setInterval(
      fetchWaiterRequests,
      5000
    );

    return () => {
      window.clearInterval(interval);
    };
  }, [isWaiter, staff?.restaurantId]);

  // Waiters receive new requests in real time.
  useEffect(() => {
    if (!isWaiter || !staff?.restaurantId) {
      return;
    }

    const token = localStorage.getItem('staffToken');
    if (!token) return;

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });

    const handleConnect = () => {
      socket.emit('join:waiter', {
        restaurantId: staff.restaurantId,
        token,
      });
    };

    const handleNewRequest = (request) => {
      setWaiterRequests((previous) => {
        const exists = previous.some(
          (item) => item.id === request.id
        );

        if (exists) return previous;
        return [request, ...previous];
      });
    };

    const handleRequestStatus = (request) => {
      if (
        request.status === 'rejected' ||
        request.status === 'completed'
      ) {
        setWaiterRequests((previous) =>
          previous.filter(
            (item) => item.id !== request.id
          )
        );
        return;
      }

      setWaiterRequests((previous) => {
        const exists = previous.some(
          (item) => item.id === request.id
        );

        if (!exists) return [request, ...previous];

        return previous.map((item) =>
          item.id === request.id ? request : item
        );
      });
    };

    socket.on('connect', handleConnect);
    socket.on('waiter:new-request', handleNewRequest);
    socket.on('waiter:status', handleRequestStatus);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('waiter:new-request', handleNewRequest);
      socket.off('waiter:status', handleRequestStatus);
      socket.disconnect();
    };
  }, [isWaiter, staff?.restaurantId]);

  // --------------------------------------------------
  // KITCHEN UI ANIMATIONS
  // --------------------------------------------------

  const pageAnimationStyles = `
    @keyframes kitchenAurora {
      0% {
        background-position: 0% 50%;
      }

      25% {
        background-position: 50% 20%;
      }

      50% {
        background-position: 100% 50%;
      }

      75% {
        background-position: 50% 80%;
      }

      100% {
        background-position: 0% 50%;
      }
    }

    @keyframes kitchenFloatOne {
      0%,
      100% {
        transform: translate3d(0, 0, 0) scale(1);
      }

      50% {
        transform: translate3d(45px, -35px, 0) scale(1.12);
      }
    }

    @keyframes kitchenFloatTwo {
      0%,
      100% {
        transform: translate3d(0, 0, 0) scale(1);
      }

      50% {
        transform: translate3d(-50px, 40px, 0) scale(1.15);
      }
    }

    @keyframes kitchenFloatThree {
      0%,
      100% {
        transform: translate3d(0, 0, 0) scale(1);
      }

      50% {
        transform: translate3d(30px, 45px, 0) scale(1.08);
      }
    }

    @keyframes kitchenPageEnter {
      from {
        opacity: 0;
        transform: translateY(18px);
      }

      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes kitchenHeaderEnter {
      from {
        opacity: 0;
        transform: translateY(-15px);
      }

      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes kitchenConnectionPulse {
      0% {
        transform: scale(1);
        box-shadow:
          0 0 0 0
          rgba(34, 197, 94, 0.45);
      }

      50% {
        transform: scale(1.25);
        box-shadow:
          0 0 0 6px
          rgba(34, 197, 94, 0);
      }

      100% {
        transform: scale(1);
        box-shadow:
          0 0 0 0
          rgba(34, 197, 94, 0);
      }
    }

    @keyframes waiterRequestPulse {
      0%,
      100% {
        box-shadow:
          0 0 0 0
          rgba(239, 68, 68, 0.30);
      }

      50% {
        box-shadow:
          0 0 0 9px
          rgba(239, 68, 68, 0);
      }
    }

    @keyframes kitchenOrderEnter {
      from {
        opacity: 0;
        transform: translateY(18px) scale(0.97);
      }

      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes kitchenBrandShine {
      0% {
        background-position: 0% 50%;
      }

      50% {
        background-position: 100% 50%;
      }

      100% {
        background-position: 0% 50%;
      }
    }

    @keyframes kitchenTaglineFloat {
      0%,
      100% {
        transform: translateY(0);
        opacity: 0.75;
      }

      50% {
        transform: translateY(-2px);
        opacity: 1;
      }
    }

    @keyframes kitchenSparkle {
      0%,
      100% {
        transform: scale(1);
        opacity: 0.5;
      }

      50% {
        transform: scale(1.35) rotate(15deg);
        opacity: 1;
      }
    }

    .kitchen-gradient {
      background-size: 400% 400%;
      animation:
        kitchenAurora
        22s
        ease-in-out
        infinite;
    }

    .kitchen-glow {
      animation:
        kitchenFloatOne
        11s
        ease-in-out
        infinite;
    }

    .kitchen-glow-reverse {
      animation:
        kitchenFloatTwo
        14s
        ease-in-out
        infinite;
    }

    .kitchen-glow-third {
      animation:
        kitchenFloatThree
        16s
        ease-in-out
        infinite;
    }

    .kitchen-page-animation {
      animation:
        kitchenPageEnter
        0.8s
        ease-out;
    }

    .kitchen-header-animation {
      animation:
        kitchenHeaderEnter
        0.7s
        ease-out;
    }

    .connection-pulse {
      animation:
        kitchenConnectionPulse
        2s
        ease-in-out
        infinite;
    }

    .waiter-pulse {
      animation:
        waiterRequestPulse
        2.2s
        ease-in-out
        infinite;
    }

    .kitchen-order-animation {
      animation:
        kitchenOrderEnter
        0.55s
        ease-out
        both;
    }

    .kitchen-brand-name {
      background: linear-gradient(
        90deg,
        #f97316,
        #ec4899,
        #8b5cf6,
        #3b82f6,
        #f97316
      );

      background-size: 300% 100%;

      -webkit-background-clip: text;
      background-clip: text;

      color: transparent;

      animation:
        kitchenBrandShine
        5s
        ease-in-out
        infinite;
    }

    .kitchen-tagline {
      animation:
        kitchenTaglineFloat
        3s
        ease-in-out
        infinite;
    }

    .kitchen-sparkle {
      animation:
        kitchenSparkle
        1.8s
        ease-in-out
        infinite;
    }

    .kitchen-sparkle:last-child {
      animation-delay: 0.9s;
    }

    .kitchen-button {
      transition:
        transform 0.25s ease,
        box-shadow 0.25s ease,
        filter 0.25s ease;
    }

    .kitchen-button:hover {
      transform: translateY(-2px);

      filter: brightness(1.04);

      box-shadow:
        0 8px 20px
        rgba(0, 0, 0, 0.12);
    }

    .kitchen-button:active {
      transform: translateY(0) scale(0.98);
    }

    @media (prefers-reduced-motion: reduce) {
      .kitchen-gradient,
      .kitchen-glow,
      .kitchen-glow-reverse,
      .kitchen-glow-third,
      .kitchen-page-animation,
      .kitchen-header-animation,
      .connection-pulse,
      .waiter-pulse,
      .kitchen-order-animation,
      .kitchen-brand-name,
      .kitchen-tagline,
      .kitchen-sparkle {
        animation: none !important;
      }
    }
  `;

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="min-h-screen relative overflow-hidden">
      <style>
        {pageAnimationStyles}
      </style>

      {/* Background */}
      <div
        className="
          fixed
          inset-0
          -z-20
          kitchen-gradient
          bg-gradient-to-br
          from-orange-200
          via-pink-200
          via-purple-200
          to-blue-300
        "
      />

      <div
        className="
          fixed
          -z-10
          -top-32
          -left-32
          w-96
          h-96
          rounded-full
          bg-orange-400/30
          blur-3xl
          kitchen-glow-third
          pointer-events-none
        "
      />

      <div
        className="
          fixed
          -z-10
          top-1/3
          -right-32
          w-[28rem]
          h-[28rem]
          rounded-full
          bg-purple-500/25
          blur-3xl
          kitchen-glow-reverse
          pointer-events-none
        "
      />

      <div
        className="
          fixed
          -z-10
          -bottom-40
          left-1/3
          w-[30rem]
          h-[30rem]
          rounded-full
          bg-cyan-400/20
          blur-3xl
          kitchen-glow
          pointer-events-none
        "
      />

      <div
        className="
          fixed
          -z-10
          top-1/2
          left-1/2
          w-[22rem]
          h-[22rem]
          -translate-x-1/2
          -translate-y-1/2
          rounded-full
          bg-yellow-300/15
          blur-3xl
          kitchen-glow-reverse
          pointer-events-none
        "
      />

      <div className="dashboard-fade">

        {/* Header */}
        <header
          className="
            bg-white/90
            backdrop-blur-xl
            shadow-sm
            px-6
            py-4
            flex
            justify-between
            items-center
            sticky
            top-0
            z-10
            kitchen-header-animation
          "
        >
          <div className="flex items-center gap-3">
            <div className="leading-tight">
              <h1
                className="
                  kitchen-brand-name
                  text-lg
                  sm:text-xl
                  font-extrabold
                  tracking-[0.18em]
                "
              >
                S P I C E&nbsp;&nbsp; G A R D E N
              </h1>

              <div
                className="
                  kitchen-tagline
                  flex
                  items-center
                  gap-1.5
                  mt-1
                "
              >
                <span className="kitchen-sparkle">
                  ✦
                </span>

                <span
                  className="
                    text-xs
                    sm:text-sm
                    font-medium
                    tracking-wide
                    text-gray-600
                  "
                >
                  Delicious Food
                </span>

                <span className="kitchen-sparkle">
                  ✦
                </span>
              </div>

              <p
                className="
                  text-[10px]
                  uppercase
                  tracking-[0.2em]
                  text-gray-400
                  font-semibold
                  mt-1
                "
              >
                {isWaiter ? 'Waiter Desk' : 'Kitchen Display'}
              </p>
            </div>

            {/* Connection status */}
            <span
              className={`
                w-2.5
                h-2.5
                rounded-full
                ${
                  connected
                    ? 'bg-green-500'
                    : 'bg-red-500'
                }
                ${
                  connected
                    ? 'connection-pulse'
                    : ''
                }
              `}
              title={
                connected
                  ? 'Live'
                  : 'Reconnecting…'
              }
            />
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500">
              {staff?.name}
            </span>

            <button
              onClick={logout}
              className="
                text-sm
                text-gray-500
                underline
                kitchen-button
              "
            >
              Log out
            </button>
          </div>
        </header>

        <main className="p-6 space-y-6">

          {/* Waiter Requests - Waiter role only */}
          {isWaiter && (
          <section
            className="
              bg-white
              rounded-2xl
              shadow-sm
              border
              border-red-200
              overflow-hidden
            "
          >
            <div
              className="
                bg-red-50
                px-5
                py-4
                border-b
                border-red-100
                flex
                items-center
                justify-between
              "
            >
              <div>
                <h2
                  className="
                    text-lg
                    font-bold
                    text-red-700
                  "
                >
                  🔔 Waiter Requests
                </h2>

                <p
                  className="
                    text-sm
                    text-red-600
                    mt-1
                  "
                >
                  Customers requesting assistance
                </p>
              </div>

              <span
                className={`
                  bg-red-500
                  text-white
                  rounded-full
                  px-3
                  py-1
                  text-sm
                  font-bold
                  ${
                    waiterRequests.length > 0
                      ? 'waiter-pulse'
                      : ''
                  }
                `}
              >
                {waiterRequests.length}
              </span>
            </div>

            {loadingRequests ? (
              <p className="p-5 text-gray-500">
                Loading waiter requests...
              </p>
            ) : requestError ? (
              <p className="p-5 text-red-500">
                {requestError}
              </p>
            ) : waiterRequests.length === 0 ? (
              <p className="p-5 text-gray-400">
                No active waiter requests.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {waiterRequests.map(
                  (request) => {
                    const processing =
                      processingRequestId ===
                      request.id;

                    return (
                      <div
                        key={request.id}
                        className="p-5"
                      >
                        <div
                          className="
                            flex
                            flex-col
                            lg:flex-row
                            lg:items-center
                            justify-between
                            gap-5
                          "
                        >
                          {/* Request info */}
                          <div>
                            <h3
                              className="
                                font-bold
                                text-gray-900
                                text-lg
                              "
                            >
                              Table{' '}
                              {request.table_number ||
                                request.table_id}
                            </h3>

                            <p
                              className="
                                text-gray-600
                                mt-1
                              "
                            >
                              {request.message ||
                                'Customer needs assistance'}
                            </p>

                            <p
                              className="
                                text-xs
                                text-gray-400
                                mt-2
                              "
                            >
                              {request.created_at
                                ? new Date(
                                    request.created_at
                                  ).toLocaleTimeString()
                                : ''}
                            </p>

                            <div className="mt-3">
                              <span
                                className={`
                                  inline-flex
                                  px-3
                                  py-1
                                  rounded-full
                                  text-xs
                                  font-bold
                                  ${
                                    request.status ===
                                    'pending'
                                      ? 'bg-yellow-100 text-yellow-700'
                                      : 'bg-green-100 text-green-700'
                                  }
                                `}
                              >
                                {request.status ===
                                'pending'
                                  ? 'WAITING FOR WAITER'
                                  : 'WAITER ACCEPTED'}
                              </span>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex flex-wrap gap-3">
                            {request.status ===
                              'pending' && (
                              <>
                                <button
                                  onClick={() =>
                                    handleAcceptWaiter(
                                      request.id
                                    )
                                  }
                                  disabled={
                                    processing
                                  }
                                  className="
                                    px-5
                                    py-2.5
                                    rounded-xl
                                    font-semibold
                                    text-white
                                    bg-green-500
                                    hover:bg-green-600
                                    disabled:bg-gray-400
                                    disabled:cursor-not-allowed
                                    transition
                                    kitchen-button
                                  "
                                >
                                  {processing
                                    ? 'Updating...'
                                    : '✓ Accept'}
                                </button>

                                <button
                                  onClick={() =>
                                    handleRejectWaiter(
                                      request.id
                                    )
                                  }
                                  disabled={
                                    processing
                                  }
                                  className="
                                    px-5
                                    py-2.5
                                    rounded-xl
                                    font-semibold
                                    text-white
                                    bg-red-500
                                    hover:bg-red-600
                                    disabled:bg-gray-400
                                    disabled:cursor-not-allowed
                                    transition
                                    kitchen-button
                                  "
                                >
                                  {processing
                                    ? 'Updating...'
                                    : '✕ Reject'}
                                </button>
                              </>
                            )}

                            {request.status ===
                              'accepted' && (
                              <button
                                onClick={() =>
                                  handleCompleteWaiter(
                                    request.id
                                  )
                                }
                                disabled={
                                  processing
                                }
                                className="
                                  px-5
                                  py-2.5
                                  rounded-xl
                                  font-semibold
                                  text-white
                                  bg-blue-500
                                  hover:bg-blue-600
                                  disabled:bg-gray-400
                                  disabled:cursor-not-allowed
                                  transition
                                  kitchen-button
                                "
                              >
                                {processing
                                  ? 'Completing...'
                                  : '✓ Mark Completed'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            )}
          </section>
          )}

          {/* Kitchen Orders - Kitchen role only */}
          {isKitchen && (
          <section>
            <div
              className="
                flex
                items-center
                justify-between
                mb-4
              "
            >
              <h2
                className="
                  text-xl
                  font-bold
                  text-gray-800
                "
              >
                Active Orders
              </h2>
            </div>

            {orders.length === 0 ? (
              <p
                className="
                  text-center
                  text-gray-400
                  mt-20
                "
              >
                No active orders right now.
              </p>
            ) : (
              <div
                className="
                  grid
                  grid-cols-1
                  sm:grid-cols-2
                  lg:grid-cols-3
                  xl:grid-cols-4
                  gap-4
                "
              >
                {orders.map(
                  (order, index) => (
                    <div
                      key={order.id}
                      className="
                        kitchen-order-animation
                      "
                      style={{
                        animationDelay:
                          `${index * 70}ms`,
                      }}
                    >
                      <OrderCard
                        order={order}
                      />
                    </div>
                  )
                )}
              </div>
            )}
          </section>
          )}
        </main>
      </div>
    </div>
  );
}
