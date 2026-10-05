import { useEffect, useState } from 'react';

import { useAuth } from '../context/AuthContext';
import { useKitchenOrders } from '../hooks/useKitchenOrders';
import OrderCard from '../components/OrderCard';

import { socket } from '../socket';


export default function DashboardPage() {

  const { staff, logout } = useAuth();

  const {
    orders,
    connected,
  } = useKitchenOrders(
    staff.restaurantId
  );


  const [waiterRequests, setWaiterRequests] =
    useState([]);

  const [loadingRequests, setLoadingRequests] =
    useState(true);

  const [requestError, setRequestError] =
    useState('');

  const [processingRequestId, setProcessingRequestId] =
    useState(null);


  /**
   * ==========================================================
   * LOAD WAITER REQUESTS
   * ==========================================================
   */
  const fetchWaiterRequests = async () => {

    try {

      setLoadingRequests(true);

      const response = await fetch(
        `http://localhost:5000/api/waiter-requests/restaurant/${staff.restaurantId}`
      );


      if (!response.ok) {
        throw new Error(
          'Failed to load waiter requests'
        );
      }


      const data =
        await response.json();


      const requests =
        Array.isArray(data)
          ? data
          : data.requests || [];


      // Only show active requests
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
        'Unable to load waiter requests.'
      );

    } finally {

      setLoadingRequests(false);

    }
  };


  /**
   * ==========================================================
   * CHANGE WAITER STATUS
   * ==========================================================
   */
  const updateWaiterStatus = async (
    requestId,
    status
  ) => {

    try {

      setProcessingRequestId(
        requestId
      );


      const response = await fetch(
        `http://localhost:5000/api/waiter-requests/${requestId}/status`,
        {
          method: 'PATCH',

          headers: {
            'Content-Type':
              'application/json',
          },

          body: JSON.stringify({
            status,
          }),
        }
      );


      const data =
        await response.json();


      if (!response.ok) {

        throw new Error(
          data.error ||
          data.message ||
          'Failed to update waiter request'
        );

      }


      console.log(
        `Waiter request ${status}:`,
        data
      );


      // The socket event also updates the UI.
      // This is just a safety refresh.
      if (
        status === 'pending' ||
        status === 'accepted'
      ) {

        setWaiterRequests(
          (prev) =>
            prev.map((request) =>
              request.id === requestId
                ? data
                : request
            )
        );

      } else {

        setWaiterRequests(
          (prev) =>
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
        error.message
      );

    } finally {

      setProcessingRequestId(
        null
      );

    }
  };


  /**
   * ==========================================================
   * ACCEPT
   * ==========================================================
   */
  const handleAcceptWaiter = (
    requestId
  ) => {

    updateWaiterStatus(
      requestId,
      'accepted'
    );

  };


  /**
   * ==========================================================
   * REJECT
   * ==========================================================
   */
  const handleRejectWaiter = (
    requestId
  ) => {

    updateWaiterStatus(
      requestId,
      'rejected'
    );

  };


  /**
   * ==========================================================
   * COMPLETE
   * ==========================================================
   */
  const handleCompleteWaiter = (
    requestId
  ) => {

    updateWaiterStatus(
      requestId,
      'completed'
    );

  };


  /**
   * ==========================================================
   * SOCKET.IO
   * ==========================================================
   */
  useEffect(() => {

    if (!staff?.restaurantId) {
      return;
    }


    // --------------------------------------------------------
    // Join kitchen room
    // --------------------------------------------------------
    const joinKitchen = () => {

      socket.emit(
        'join:kitchen',
        staff.restaurantId
      );

    };


    if (socket.connected) {
      joinKitchen();
    }


    socket.on(
      'connect',
      joinKitchen
    );


    // --------------------------------------------------------
    // Load existing requests
    // --------------------------------------------------------
    fetchWaiterRequests();


    // --------------------------------------------------------
    // New waiter request
    // --------------------------------------------------------
    const handleNewWaiterRequest = (
      request
    ) => {

      console.log(
        'New waiter request:',
        request
      );


      if (
        request.status !==
        'pending'
      ) {
        return;
      }


      setWaiterRequests(
        (prev) => {

          if (
            prev.some(
              (item) =>
                item.id === request.id
            )
          ) {

            return prev;

          }


          return [
            request,
            ...prev,
          ];

        }
      );


      // Kitchen alert
      alert(
        `🔔 New waiter request!\n\nTable ${
          request.table_number ||
          request.table_id
        }`
      );

    };


    // --------------------------------------------------------
    // Waiter status changed
    // --------------------------------------------------------
    const handleWaiterStatus = (
      request
    ) => {

      console.log(
        'Waiter status changed:',
        request
      );


      if (
        request.status ===
        'pending'
      ) {

        setWaiterRequests(
          (prev) => {

            if (
              prev.some(
                (item) =>
                  item.id === request.id
              )
            ) {

              return prev;

            }


            return [
              request,
              ...prev,
            ];

          }
        );

        return;
      }


      if (
        request.status ===
        'accepted'
      ) {

        setWaiterRequests(
          (prev) =>
            prev.map(
              (item) =>
                item.id === request.id
                  ? request
                  : item
            )
        );

        return;
      }


      // rejected / completed
      setWaiterRequests(
        (prev) =>
          prev.filter(
            (item) =>
              item.id !== request.id
          )
      );

    };


    socket.on(
      'waiter:new-request',
      handleNewWaiterRequest
    );


    socket.on(
      'waiter:status',
      handleWaiterStatus
    );


    return () => {

      socket.off(
        'connect',
        joinKitchen
      );

      socket.off(
        'waiter:new-request',
        handleNewWaiterRequest
      );

      socket.off(
        'waiter:status',
        handleWaiterStatus
      );

    };

  }, [
    staff?.restaurantId,
  ]);


  /*
 * ==========================================================
 * KITCHEN UI ANIMATIONS ONLY
 * ==========================================================
 */
const pageAnimationStyles = `
  /* --------------------------------------------------------
     AURORA BACKGROUND
  --------------------------------------------------------- */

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


  /* --------------------------------------------------------
     FLOATING LIGHTS
  --------------------------------------------------------- */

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


  /* --------------------------------------------------------
     PAGE ENTRANCE
  --------------------------------------------------------- */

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


  /* --------------------------------------------------------
     LIVE CONNECTION
  --------------------------------------------------------- */

  @keyframes kitchenConnectionPulse {
    0% {
      transform: scale(1);
      box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.45);
    }

    50% {
      transform: scale(1.25);
      box-shadow: 0 0 0 6px rgba(34, 197, 94, 0);
    }

    100% {
      transform: scale(1);
      box-shadow: 0 0 0 0 rgba(34, 197, 94, 0);
    }
  }


  /* --------------------------------------------------------
     WAITER REQUEST ALERT
  --------------------------------------------------------- */

  @keyframes waiterRequestPulse {
    0%,
    100% {
      box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.30);
    }

    50% {
      box-shadow: 0 0 0 9px rgba(239, 68, 68, 0);
    }
  }


  /* --------------------------------------------------------
     ORDER CARD ENTRANCE
  --------------------------------------------------------- */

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


  /* --------------------------------------------------------
     RESTAURANT NAME ANIMATION
  --------------------------------------------------------- */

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


  /* --------------------------------------------------------
     TAGLINE ANIMATION
  --------------------------------------------------------- */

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


  .kitchen-tagline {
    animation:
      kitchenTaglineFloat
      3s
      ease-in-out
      infinite;
  }


  /* --------------------------------------------------------
     SPARKLE ANIMATION
  --------------------------------------------------------- */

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


  /* --------------------------------------------------------
     ANIMATION CLASSES
  --------------------------------------------------------- */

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


  /* --------------------------------------------------------
     BUTTON ANIMATION
  --------------------------------------------------------- */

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
      0 8px 20px rgba(0, 0, 0, 0.12);
  }


  .kitchen-button:active {
    transform: translateY(0) scale(0.98);
  }


  /* --------------------------------------------------------
     REDUCED MOTION
  --------------------------------------------------------- */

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


  return (
    <div className="min-h-screen relative overflow-hidden">

      <style>{pageAnimationStyles}</style>


      {/* =====================================================
          ANIMATED COLORFUL BACKGROUND
      ====================================================== */}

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


        {/* =====================================================
            HEADER
        ====================================================== */}

    <header className="bg-white/90 backdrop-blur-xl shadow-sm px-6 py-4 flex justify-between items-center sticky top-0 z-10 kitchen-header-animation">

  {/* Restaurant Branding */}
  <div className="flex items-center gap-3">

    <div className="leading-tight">

      {/* Animated Restaurant Name */}
      <h1 className="kitchen-brand-name text-lg sm:text-xl font-extrabold tracking-[0.18em]">
        S P I C E&nbsp;&nbsp; G A R D E N
      </h1>

      {/* Animated Tagline */}
      <div className="kitchen-tagline flex items-center gap-1.5 mt-1">
        
        <span className="kitchen-sparkle">✦</span>

        <span className="text-xs sm:text-sm font-medium tracking-wide text-gray-600">
          Delicious Food
        </span>

        <span className="kitchen-sparkle">✦</span>

      </div>

      {/* Page Name */}
      <p className="text-[10px] uppercase tracking-[0.2em] text-gray-400 font-semibold mt-1">
        Kitchen Display
      </p>

    </div>

    {/* Connection Status */}
    <span
      className={`w-2.5 h-2.5 rounded-full ${
        connected ? 'bg-green-500' : 'bg-red-500'
      } ${
        connected ? 'connection-pulse' : ''
      }`}
      title={connected ? 'Live' : 'Reconnecting…'}
    />

  </div>

  {/* Right Side */}
  <div className="flex items-center gap-4">

    <span className="text-sm text-gray-500">
      {staff.name}
    </span>

    <button
      onClick={logout}
      className="text-sm text-gray-500 underline kitchen-button"
    >
      Log out
    </button>

  </div>

</header>


        <main className="p-6 space-y-6">


          {/* ===================================================
              WAITER REQUESTS
          ==================================================== */}

          <section className="bg-white rounded-2xl shadow-sm border border-red-200 overflow-hidden">

            <div className="bg-red-50 px-5 py-4 border-b border-red-100 flex items-center justify-between">

              <div>

                <h2 className="text-lg font-bold text-red-700">
                  🔔 Waiter Requests
                </h2>

                <p className="text-sm text-red-600 mt-1">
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

                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">


                          {/* REQUEST INFO */}

                          <div>

                            <h3 className="font-bold text-gray-900 text-lg">

                              Table {
                                request.table_number ||
                                request.table_id
                              }

                            </h3>


                            <p className="text-gray-600 mt-1">

                              {
                                request.message ||
                                'Customer needs assistance'
                              }

                            </p>


                            <p className="text-xs text-gray-400 mt-2">

                              {
                                request.created_at
                                  ? new Date(
                                      request.created_at
                                    ).toLocaleTimeString()
                                  : ''
                              }

                            </p>


                            {/* STATUS */}

                            <div className="mt-3">

                              <span
                                className={`inline-flex px-3 py-1 rounded-full text-xs font-bold ${
                                  request.status ===
                                  'pending'
                                    ? 'bg-yellow-100 text-yellow-700'
                                    : 'bg-green-100 text-green-700'
                                }`}
                              >

                                {
                                  request.status ===
                                  'pending'
                                    ? 'WAITING FOR WAITER'
                                    : 'WAITER ACCEPTED'
                                }

                              </span>

                            </div>

                          </div>


                          {/* ACTIONS */}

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
                                  disabled={processing}
                                  className="px-5 py-2.5 rounded-xl font-semibold text-white bg-green-500 hover:bg-green-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition kitchen-button"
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
                                  disabled={processing}
                                  className="px-5 py-2.5 rounded-xl font-semibold text-white bg-red-500 hover:bg-red-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition kitchen-button"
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
                                disabled={processing}
                                className="px-5 py-2.5 rounded-xl font-semibold text-white bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition kitchen-button"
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


          {/* ===================================================
              KITCHEN ORDERS
          ==================================================== */}

          <section>

            <div className="flex items-center justify-between mb-4">

              <h2 className="text-xl font-bold text-gray-800">
                Active Orders
              </h2>

            </div>


            {orders.length === 0 ? (

              <p className="text-center text-gray-400 mt-20">
                No active orders right now.
              </p>

            ) : (

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">

               {orders.map(
  (order, index) => (
    <div
      key={order.id}
      className="kitchen-order-animation"
      style={{
        animationDelay: `${index * 70}ms`,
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

        </main>

      </div>

    </div>
  );
}