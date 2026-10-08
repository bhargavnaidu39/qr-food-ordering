import { useEffect, useMemo, useState } from 'react';
import { socket } from '../socket';
import {
  callWaiter,
  getActiveWaiterRequest,
} from '../services/api';
import { useParams, useNavigate } from 'react-router-dom';
import {
  resolveTable,
  getPublicMenu,
} from '../api';
import { useCart } from '../context/CartContext';

export default function MenuPage() {
  const { token } = useParams();
  const navigate = useNavigate();

  const {
    addItem,
    itemCount,
    totalAmount,
  } = useCart();

  const [table, setTable] = useState(null);
  const [menu, setMenu] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ==========================================================
  // WAITER STATE
  // ==========================================================

  const [waiterRequest, setWaiterRequest] = useState(null);
  const [waiterCalling, setWaiterCalling] = useState(false);
  const [waiterMessage, setWaiterMessage] = useState('');
  const [waiterStatusLoading, setWaiterStatusLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // ==========================================================
  // LOAD TABLE + MENU
  // ==========================================================

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!token) {
        setLoading(false);
        setError('This QR code is missing a table token.');
        return;
      }

      try {
        setLoading(true);
        setError(null);
        setTable(null);
        setMenu([]);

        // Step 1: Resolve QR token to table + restaurant.
        let tableData;

        try {
          const response = await resolveTable(token);
          tableData = response.data;
        } catch (err) {
          if (cancelled) return;

          console.error('QR/table resolution failed:', err);

          const status = err.response?.status;

          if (status === 404) {
            setError(
              'This QR code is invalid or the table is inactive. Please ask staff for help.'
            );
          } else if (status === 409) {
            setError(
              err.response?.data?.message ||
                'This table is currently occupied by another customer. Please wait until the current order is completed.'
            );
          } else if (!err.response) {
            setError(
              'Unable to connect to the food-ordering server. Please check the connection and try again.'
            );
          } else {
            setError(
              err.response?.data?.error ||
                'Unable to open this table. Please scan the QR code again.'
            );
          }

          return;
        }

        if (cancelled) return;

        if (
          !tableData ||
          !Number.isInteger(Number(tableData.restaurant_id))
        ) {
          console.error('Invalid table response:', tableData);
          setError(
            'The QR code returned invalid restaurant information. Please generate a new QR code.'
          );
          return;
        }

        setTable(tableData);

        // Step 2: Load the public menu for this restaurant.
        try {
          const response = await getPublicMenu(
            Number(tableData.restaurant_id)
          );

          if (cancelled) return;

          const menuData = response.data;

          if (!Array.isArray(menuData)) {
            console.error('Invalid menu response:', menuData);
            setError(
              'The restaurant menu returned an invalid response. Please try again.'
            );
            return;
          }

          setMenu(menuData);
        } catch (err) {
          if (cancelled) return;

          console.error('Public menu request failed:', err);

          const status = err.response?.status;

          if (status === 404) {
            setError(
              'The restaurant menu could not be found. Please ask staff to check the menu setup.'
            );
          } else if (!err.response) {
            setError(
              'Unable to connect to the menu server. Please check your internet connection and try again.'
            );
          } else {
            setError(
              err.response?.data?.error ||
                'Unable to load the restaurant menu. Please try again.'
            );
          }
        }
      } catch (err) {
        if (cancelled) return;

        console.error('Unexpected menu page error:', err);

        setError(
          err.response?.data?.error ||
            'Something went wrong while loading the menu. Please try again.'
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [token]);

  // ==========================================================
  // WAITER STATUS MESSAGE
  // ==========================================================

  const getWaiterStatusMessage = (status) => {
    switch (status) {
      case 'pending':
        return 'Waiter has been notified. Waiting for confirmation.';

      case 'accepted':
        return '✓ Waiter has accepted your request and is coming to your table.';

      case 'rejected':
        return 'Waiter request was rejected. Please try again or ask staff for assistance.';

      case 'completed':
        return '✓ Waiter assistance completed.';

      default:
        return '';
    }
  };

  // ==========================================================
  // LOAD CURRENT WAITER REQUEST
  // ==========================================================

 useEffect(() => {
  if (!table?.id || !table?.sessionToken) {
    return;
  }

  let cancelled = false;

  const loadActiveWaiterRequest = async () => {
    try {
      setWaiterStatusLoading(true);

      const data = await getActiveWaiterRequest(
        table.id,
        table.sessionToken
      );

      if (cancelled) {
        return;
      }

      const request = data.request || null;

      setWaiterRequest(request);

      if (request?.status) {
        setWaiterMessage(
          getWaiterStatusMessage(request.status)
        );
      } else {
        setWaiterMessage('');
      }
    } catch (err) {
      if (!cancelled) {
        console.error(
          'Failed to load waiter request:',
          err
        );
      }
    } finally {
      if (!cancelled) {
        setWaiterStatusLoading(false);
      }
    }
  };
    loadActiveWaiterRequest();

    return () => {
      cancelled = true;
    };
  }, [
  table?.id,
  table?.sessionToken,
]);
  // ==========================================================
  // SOCKET.IO
  // ==========================================================

  useEffect(() => {
    if (!table?.id || !table?.sessionToken) {
      return;
    }

    // --------------------------------------------------------
    // JOIN CUSTOMER TABLE ROOM
    // --------------------------------------------------------

    const joinTable = () => {
      console.log(
        'Joining customer table room:',
        table.id
      );

      socket.emit('join:table', {
        tableId: table.id,
        sessionToken: table.sessionToken,
      });
    };

    // Join immediately if socket is already connected
    if (socket.connected) {
      joinTable();
    }

    // Join when socket connects/reconnects
    socket.on('connect', joinTable);

    // --------------------------------------------------------
    // WAITER STATUS UPDATE
    // --------------------------------------------------------

    const handleWaiterStatus = (request) => {
      console.log(
        'Customer waiter status:',
        request
      );

      // Make sure this update belongs to this customer's table
      if (
        String(request.table_id) !==
        String(table.id)
      ) {
        return;
      }

      setWaiterRequest(request);

      setWaiterMessage(
        getWaiterStatusMessage(request.status)
      );
    };

    socket.on(
      'waiter:status',
      handleWaiterStatus
    );

    // --------------------------------------------------------
    // CLEANUP
    // --------------------------------------------------------

    return () => {
      socket.off(
        'connect',
        joinTable
      );

      socket.off(
        'waiter:status',
        handleWaiterStatus
      );
    };
  }, [
    table?.id,
    table?.sessionToken,
  ]);

  // ==========================================================
  // CALL WAITER
  // ==========================================================

  const handleCallWaiter = async () => {
    if (!table) {
      setWaiterMessage(
        'Table information is unavailable.'
      );

      return;
    }

    // --------------------------------------------------------
    // PREVENT DUPLICATE ACTIVE REQUESTS
    // --------------------------------------------------------

    if (
      waiterRequest?.status === 'pending' ||
      waiterRequest?.status === 'accepted'
    ) {
      return;
    }

    try {
      setWaiterCalling(true);
      setWaiterMessage('');

const result = await callWaiter({
  tableId: table.id,
  sessionToken: table.sessionToken,
  message: 'Customer needs assistance',
});
      console.log(
        'Waiter request created:',
        result
      );

      if (result.request) {
        setWaiterRequest(
          result.request
        );

        setWaiterMessage(
          getWaiterStatusMessage(
            result.request.status || 'pending'
          )
        );
      } else {
        setWaiterMessage(
          'Waiter request sent.'
        );
      }
    } catch (err) {
      console.error(
        'Call waiter error:',
        err
      );

      setWaiterMessage(
        err.response?.data?.error ||
          'Unable to call waiter.'
      );
    } finally {
      setWaiterCalling(false);
    }
  };

  // ==========================================================
  // UNIQUE CATEGORIES
  // ==========================================================

  const categories = useMemo(() => {
    const categoryNames = menu
      .map((item) => item.category_name)
      .filter(Boolean);

    return [
      'All',
      ...new Set(categoryNames),
    ];
  }, [menu]);

  // ==========================================================
  // SEARCH + CATEGORY FILTERING
  // ==========================================================

  const filteredMenu = useMemo(() => {
    const searchText =
      search.trim().toLowerCase();

    return menu.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        item.category_name === selectedCategory;

      const matchesSearch =
        !searchText ||
        item.name
          ?.toLowerCase()
          .includes(searchText) ||
        item.description
          ?.toLowerCase()
          .includes(searchText);

      return (
        matchesCategory &&
        matchesSearch
      );
    });
  }, [
    menu,
    search,
    selectedCategory,
  ]);

  // ==========================================================
  // GROUP MENU BY CATEGORY
  // ==========================================================

  const groupedMenu = useMemo(() => {
    return filteredMenu.reduce(
      (groups, item) => {
        const category =
          item.category_name || 'Other';

        if (!groups[category]) {
          groups[category] = [];
        }

        groups[category].push(item);

        return groups;
      },
      {}
    );
  }, [filteredMenu]);

  // ==========================================================
  // LOADING
  // ==========================================================

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-3">
            🍽️
          </div>

          <p className="text-gray-500 text-lg">
            Loading menu...
          </p>
        </div>
      </div>
    );
  }

  // ==========================================================
  // ERROR
  // ==========================================================

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-5">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
          <div className="text-5xl mb-4">
            ⚠️
          </div>

          <h1 className="text-xl font-bold text-gray-900 mb-3">
            Unable to load menu
          </h1>

          <p className="text-gray-500">
            {error}
          </p>

          <button
            onClick={() =>
              window.location.reload()
            }
            className="mt-6 bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-semibold"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // ==========================================================
  // WAITER STATUS HELPERS
  // ==========================================================

  const isPending =
    waiterRequest?.status === 'pending';

  const isAccepted =
    waiterRequest?.status === 'accepted';

  const isRejected =
    waiterRequest?.status === 'rejected';

  const isCompleted =
    waiterRequest?.status === 'completed';

  // ==========================================================
  // MAIN UI
  // ==========================================================
const pageAnimationStyles = `
  @keyframes gradientMove {
    0% {
      background-position: 0% 50%;
    }

    25% {
      background-position: 50% 100%;
    }

    50% {
      background-position: 100% 50%;
    }

    75% {
      background-position: 50% 0%;
    }

    100% {
      background-position: 0% 50%;
    }
  }

  .animate-gradient {
    animation: gradientMove 10s ease infinite;
  }

  @keyframes restaurantLogoFloat {
    0% {
      transform: translateY(0) rotate(0deg);
    }

    50% {
      transform: translateY(-4px) rotate(2deg);
    }

    100% {
      transform: translateY(0) rotate(0deg);
    }
  }

  .restaurant-logo-animation {
    animation: restaurantLogoFloat 3s ease-in-out infinite;
  }

  @keyframes restaurantNameShine {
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

  .restaurant-name-animation {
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

    animation: restaurantNameShine 5s ease-in-out infinite;
  }

  @keyframes restaurantGlow {
    0%,
    100% {
      box-shadow:
        0 0 0 rgba(249, 115, 22, 0.25),
        0 0 0 rgba(139, 92, 246, 0.15);
    }

    50% {
      box-shadow:
        0 0 22px rgba(249, 115, 22, 0.35),
        0 0 35px rgba(139, 92, 246, 0.2);
    }
  }

  .restaurant-logo-glow {
    animation: restaurantGlow 3s ease-in-out infinite;
  }

  @keyframes taglineFade {
    0%,
    100% {
      opacity: 0.7;
    }

    50% {
      opacity: 1;
    }
  }

  .restaurant-tagline-animation {
    animation: taglineFade 3s ease-in-out infinite;
  }
`;
  return (
    <div
className="
  relative
  left-1/2
  -translate-x-1/2
  w-screen
  min-h-screen
  pb-28
  bg-gradient-to-br
  from-orange-200
  via-pink-200
  via-purple-200
  to-blue-300
  bg-[length:300%_300%]
  animate-gradient
"
>
<style>{pageAnimationStyles}</style>
      {/* =====================================================
          HEADER
      ====================================================== */}

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-200">
        <div className="w-full px-6 sm:px-8 lg:px-12 xl:px-16">

          <div className="flex items-center justify-between py-4">

            {/* Restaurant */}

            <div className="flex items-center gap-3">

  {/* RESTAURANT LOGO */}

  <div
    className="
      restaurant-logo-animation
      restaurant-logo-glow
      w-12
      h-12
      rounded-xl
      bg-gradient-to-br
      from-orange-500
      via-pink-500
      to-purple-600
      flex
      items-center
      justify-center
      text-2xl
      shadow-lg
      flex-shrink-0
    "
  >
    🍴
  </div>

  {/* RESTAURANT NAME */}

  <div className="min-w-0">

    <h1
      className="
        restaurant-name-animation
        text-xl
        sm:text-2xl
        font-extrabold
        leading-tight
        tracking-tight
        truncate
      "
    >
      {table?.restaurant_name || 'Restaurant'}
    </h1>

    <p
      className="
        restaurant-tagline-animation
        text-xs
        sm:text-sm
        text-gray-600
        font-medium
      "
    >
     Delicious Food, Happy Moments
    </p>

  </div>

</div>

            {/* Table + Call Waiter */}

            <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2">

              <div className="bg-orange-50 border border-orange-100 text-orange-700 px-4 py-2 rounded-xl font-semibold text-sm sm:text-base">
                🛒 Table {table?.table_number}
              </div>

              <button
                type="button"
                onClick={handleCallWaiter}
                disabled={
                  waiterCalling ||
                  isPending ||
                  isAccepted
                }
                className="
                  bg-red-500
                  hover:bg-red-600
                  disabled:bg-gray-400
                  disabled:cursor-not-allowed
                  text-white
                  px-4
                  py-2
                  rounded-xl
                  font-semibold
                  text-sm
                  transition
                  shadow-sm
                  whitespace-nowrap
                "
              >
                {waiterCalling
                  ? 'Calling...'
                  : isPending
                  ? '⏳ Waiter Requested'
                  : isAccepted
                  ? '✓ Waiter Accepted'
                  : '🔔 Call Waiter'}
              </button>

            </div>

          </div>

        </div>
      </header>

      {/* =====================================================
          WAITER STATUS
      ====================================================== */}

      {(waiterMessage ||
        waiterRequest) && (

        <div className="px-6 sm:px-8 lg:px-12 xl:px-16 pt-4">

          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-5">

            {/* HEADER */}

            <div className="flex items-center justify-between mb-4">

              <div>
                <h2 className="font-bold text-gray-900 text-lg">
                  🔔 Waiter Assistance
                </h2>

                <p className="text-sm text-gray-500">
                  Live request status
                </p>
              </div>

              {waiterStatusLoading && (
                <span className="text-xs text-gray-400">
                  Checking...
                </span>
              )}

            </div>

            {/* ==================================================
                STATUS TIMELINE
            =================================================== */}

            {waiterRequest && (

              <div className="space-y-4">

                {/* REQUEST SENT */}

                <div className="flex items-center gap-3">

                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      [
                        'pending',
                        'accepted',
                        'completed',
                      ].includes(
                        waiterRequest.status
                      )
                        ? 'bg-yellow-500 text-white'
                        : 'bg-gray-200 text-gray-400'
                    }`}
                  >
                    ✓
                  </div>

                  <div>
                    <p className="font-semibold text-gray-800">
                      Request Sent
                    </p>

                    <p className="text-xs text-gray-500">
                      Waiter has been notified
                    </p>
                  </div>

                </div>

                {/* ACCEPTED */}

                {!isRejected && (
                  <div className="flex items-center gap-3">

                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        [
                          'accepted',
                          'completed',
                        ].includes(
                          waiterRequest.status
                        )
                          ? 'bg-green-500 text-white'
                          : 'bg-gray-200 text-gray-400'
                      }`}
                    >
                      ✓
                    </div>

                    <div>
                      <p className="font-semibold text-gray-800">
                        Waiter Accepted
                      </p>

                      <p className="text-xs text-gray-500">
                        The waiter is coming to your table
                      </p>
                    </div>

                  </div>
                )}

                {/* REJECTED */}

                {isRejected && (
                  <div className="flex items-center gap-3">

                    <div className="w-8 h-8 rounded-full flex items-center justify-center bg-red-500 text-white">
                      ✕
                    </div>

                    <div>
                      <p className="font-semibold text-red-700">
                        Request Rejected
                      </p>

                      <p className="text-xs text-gray-500">
                        The waiter was unable to accept this request
                      </p>
                    </div>

                  </div>
                )}

                {/* COMPLETED */}

                {!isRejected && (
                  <div className="flex items-center gap-3">

                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        waiterRequest.status ===
                        'completed'
                          ? 'bg-blue-500 text-white'
                          : 'bg-gray-200 text-gray-400'
                      }`}
                    >
                      ✓
                    </div>

                    <div>
                      <p className="font-semibold text-gray-800">
                        Assistance Completed
                      </p>

                      <p className="text-xs text-gray-500">
                        Waiter request completed
                      </p>
                    </div>

                  </div>
                )}

              </div>
            )}

            {/* ==================================================
                CURRENT MESSAGE
            =================================================== */}

            {waiterMessage && (

              <div
                className={`mt-5 rounded-xl px-4 py-3 text-sm font-semibold ${
                  isAccepted
                    ? 'bg-green-50 border border-green-200 text-green-700'
                    : isRejected
                    ? 'bg-red-50 border border-red-200 text-red-700'
                    : isCompleted
                    ? 'bg-blue-50 border border-blue-200 text-blue-700'
                    : 'bg-yellow-50 border border-yellow-200 text-yellow-700'
                }`}
              >
                {waiterMessage}
              </div>
            )}

            {/* ==================================================
                CALL AGAIN AFTER REJECTION / COMPLETION
            =================================================== */}

            {(isRejected ||
              isCompleted) && (

              <button
                type="button"
                onClick={handleCallWaiter}
                disabled={waiterCalling}
                className="
                  mt-4
                  w-full
                  bg-red-500
                  hover:bg-red-600
                  disabled:bg-gray-400
                  text-white
                  py-3
                  rounded-xl
                  font-semibold
                  transition
                "
              >
                {waiterCalling
                  ? 'Calling...'
                  : '🔔 Call Waiter Again'}
              </button>
            )}

          </div>

        </div>
      )}

      {/* =====================================================
          MAIN
      ====================================================== */}

      <main className="w-full px-6 sm:px-8 lg:px-12 xl:px-16">

        {/* SEARCH */}

        <div className="pt-5">

          <div className="relative">

            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-xl">
              🔍
            </span>

            <input
              type="text"
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Search food items..."
              className="
                w-full
                bg-white
                border
                border-gray-200
                rounded-xl
                py-4
                pl-12
                pr-5
                text-gray-800
                outline-none
                focus:border-orange-400
                focus:ring-2
                focus:ring-orange-100
                shadow-sm
              "
            />

          </div>

        </div>

        {/* CATEGORY NAVIGATION */}

        <div className="py-5">

          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">

            {categories.map((category) => (

              <button
                key={category}
                onClick={() =>
                  setSelectedCategory(
                    category
                  )
                }
                className={`
                  flex-shrink-0
                  px-6
                  py-3
                  rounded-xl
                  font-semibold
                  text-sm
                  transition-all
                  ${
                    selectedCategory ===
                    category
                      ? 'bg-gradient-to-r from-purple-500 to-purple-600 text-white shadow-md'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }
                `}
              >
                {category}
              </button>

            ))}

          </div>

        </div>

        {/* SEARCH EMPTY STATE */}

        {filteredMenu.length === 0 && (

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-12 text-center">

            <div className="text-5xl mb-4">
              🔍
            </div>

            <h2 className="text-xl font-bold text-gray-900">
              No items found
            </h2>

            <p className="text-gray-500 mt-2">
              Try another search or category.
            </p>

            <button
              onClick={() => {
                setSearch('');
                setSelectedCategory('All');
              }}
              className="mt-5 bg-orange-500 text-white px-6 py-3 rounded-xl font-semibold"
            >
              Show All Items
            </button>

          </div>
        )}

        {/* MENU CATEGORIES */}

        <div className="space-y-10 pb-8">

          {Object.entries(
            groupedMenu
          ).map(
            ([category, items]) => (

              <section key={category}>

                {/* Category heading */}

                <div className="flex items-center gap-3 mb-5">

                  <div className="w-1.5 h-8 bg-orange-500 rounded-full" />

                  <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
                    {category}
                  </h2>

                </div>

                {/* CARD GRID */}

                <div
                  className="
                    grid
                    grid-cols-1
                    sm:grid-cols-2
                    lg:grid-cols-3
                    gap-6
                  "
                >

                  {items.map((item) => (

                    <MenuItemCard
                      key={item.id}
                      item={item}
                      onAdd={addItem}
                    />

                  ))}

                </div>

              </section>
            )
          )}

        </div>

      </main>

      {/* =====================================================
          STICKY CART
      ====================================================== */}

      {itemCount > 0 && (

        <div className="fixed bottom-0 left-0 right-0 z-50">

          <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-[0_-5px_20px_rgba(0,0,0,0.15)]">

            <div
              className="
                max-w-[1600px]
                mx-auto
                px-4
                sm:px-6
                lg:px-8
                py-4
              "
            >

              <div className="flex items-center justify-between gap-4">

                {/* Cart count */}

                <div className="flex items-center gap-3">

                  <div className="text-3xl">
                    🛒
                  </div>

                  <div>

                    <p className="font-bold text-lg leading-tight">
                      {itemCount} item
                      {itemCount !== 1
                        ? 's'
                        : ''}
                    </p>

                    <p className="text-orange-100 text-sm">
                      Ready to order
                    </p>

                  </div>

                </div>

                {/* Total + button */}

                <div className="flex items-center gap-4">

                  <span className="font-bold text-xl sm:text-2xl">
                    ₹
                    {totalAmount.toFixed(
                      2
                    )}
                  </span>

                  <button
                    onClick={() =>
                      navigate(
                        `/order/${token}/cart`
                      )
                    }
                    className="
                      bg-white
                      text-orange-600
                      px-5
                      sm:px-7
                      py-3
                      rounded-full
                      font-bold
                      shadow-sm
                      hover:bg-orange-50
                      transition
                      whitespace-nowrap
                    "
                  >
                    View Cart →
                  </button>

                </div>

              </div>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}

// ============================================================
// MENU ITEM CARD
// ============================================================

function MenuItemCard({ item, onAdd }) {
const apiBase =
  import.meta.env.VITE_API_URL ||
  'https://qr-food-backend-d54u.onrender.com/api';

const serverBase =
  apiBase.replace(/\/api\/?$/, '');

const imageUrl = item.image_url
  ? `${serverBase}${item.image_url}`
  : null;
  return (
    <article
      className="
        group
        bg-white
        rounded-2xl
        overflow-hidden
        border
        border-gray-200
        shadow-sm
        hover:shadow-xl
        transition-all
        duration-300
      "
    >

      {/* IMAGE */}

      <div
        className="
          relative
          w-full
          h-[250px]
          sm:h-[270px]
          lg:h-[280px]
          overflow-hidden
          bg-gray-100
        "
      >

        {imageUrl ? (

          <img
            src={imageUrl}
            alt={item.name}
            className="
              w-full
              h-full
              object-cover
              group-hover:scale-105
              transition-transform
              duration-500
            "
          />

        ) : (

          <div
            className="
              w-full
              h-full
              flex
              items-center
              justify-center
              text-7xl
              bg-gray-100
            "
          >
            🍽️
          </div>

        )}

        {/* Availability */}

        <div
          className="
            absolute
            top-4
            left-4
            bg-green-500
            text-white
            px-4
            py-2
            rounded-full
            text-sm
            font-bold
            shadow-md
          "
        >
          Available
        </div>

        {/* Price */}

        <div
          className="
            absolute
            top-4
            right-4
            bg-white
            text-gray-900
            px-4
            py-2
            rounded-full
            text-base
            sm:text-lg
            font-bold
            shadow-md
          "
        >
          ₹
          {parseFloat(
            item.price
          ).toFixed(2)}
        </div>

      </div>

      {/* CARD CONTENT */}

      <div className="p-5">

        {/* Name + price */}

        <div className="flex items-start justify-between gap-3">

          <h3
            className="
              text-xl
              sm:text-2xl
              font-bold
              text-gray-900
              leading-tight
            "
          >
            {item.name}
          </h3>

          <span
            className="
              text-lg
              font-bold
              text-gray-900
              whitespace-nowrap
            "
          >
            ₹
            {parseFloat(
              item.price
            ).toFixed(2)}
          </span>

        </div>

        {/* Description */}

        {item.description && (

          <p
            className="
              text-gray-500
              text-sm
              sm:text-base
              mt-2
              leading-relaxed
              min-h-[44px]
            "
          >
            {item.description}
          </p>

        )}

        {/* Kitchen */}

        {item.kitchen_name && (

          <p className="text-purple-600 text-sm font-medium mt-2">
            📍 {item.kitchen_name}
          </p>

        )}

        {/* TIME + CATEGORY */}

        <div
          className="
            flex
            flex-wrap
            items-center
            gap-3
            mt-5
          "
        >

          {item.preparation_time && (

            <span
              className="
                inline-flex
                items-center
                gap-1.5
                bg-gray-100
                text-gray-700
                px-4
                py-2
                rounded-full
                text-sm
                font-medium
              "
            >
              ⏱ {item.preparation_time} min
            </span>

          )}

          {item.category_name && (

            <span
              className="
                bg-purple-50
                text-purple-600
                px-4
                py-2
                rounded-full
                text-sm
                font-medium
              "
            >
              {item.category_name}
            </span>

          )}

        </div>

        {/* ADD BUTTON */}

        <button
          onClick={() => onAdd(item)}
          className="
            w-full
            mt-5
            bg-orange-500
            hover:bg-orange-600
            active:scale-[0.98]
            text-white
            font-bold
            text-base
            sm:text-lg
            py-3.5
            rounded-xl
            transition-all
            shadow-sm
          "
        >
          🛒 &nbsp; + Add to Cart
        </button>

      </div>

    </article>
  );
}
