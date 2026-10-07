import { useState } from 'react';
import {
  useParams,
  useNavigate,
} from 'react-router-dom';

import {
  useCart,
} from '../context/CartContext';

import {
  resolveTable,
  placeOrder,
} from '../api';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  'https://qr-food-backend-d54u.onrender.com/api';

const SERVER_BASE = API_BASE.replace(
  /\/api\/?$/,
  ''
);

export default function CartPage() {
  const { token } = useParams();
  const navigate = useNavigate();

  const {
    cartItems,
    updateQuantity,
    totalAmount,
    clearCart,
  } = useCart();

  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState(null);

  async function handlePlaceOrder() {
    setPlacing(true);
    setError(null);

    try {
      // Resolve QR token and active table session
      const { data: table } =
        await resolveTable(token);

      if (!table?.id) {
        throw new Error(
          'Unable to identify the table. Please scan the QR code again.'
        );
      }

      if (!table?.sessionToken) {
        throw new Error(
          'No active table session found. Please scan the QR code again.'
        );
      }

      if (cartItems.length === 0) {
        throw new Error(
          'Your cart is empty.'
        );
      }

      // Place order
      const { data: order } =
        await placeOrder({
          tableId: table.id,
          sessionToken: table.sessionToken,

          items: cartItems.map(
            ({
              item,
              quantity,
              notes,
            }) => ({
              menuItemId: item.id,
              quantity,
              notes,
            })
          ),
        });

      if (!order?.id) {
        throw new Error(
          'Order could not be created.'
        );
      }

      // Save active order
      localStorage.setItem(
        'activeOrder',
        JSON.stringify({
          orderId: order.id,
          tableId: table.id,
          token,
          sessionId: table.sessionId,
          sessionToken:
            table.sessionToken,
        })
      );

      // Clear cart
      clearCart();

      // Go to order status
      navigate(
        `/order/${token}/status`,
        {
          state: {
            orderId: order.id,
            tableId: table.id,
            sessionId:
              table.sessionId,
            sessionToken:
              table.sessionToken,
          },
        }
      );
    } catch (err) {
      console.error(
        'Failed to place order:',
        err
      );

      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Failed to place order. Please try again.'
      );
    } finally {
      setPlacing(false);
    }
  }

  // --------------------------------------------------
  // EMPTY CART
  // --------------------------------------------------

  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-5">
        <div className="bg-white rounded-3xl shadow-sm border p-8 text-center max-w-sm w-full">
          <div className="text-6xl mb-5">
            🛒
          </div>

          <h2 className="text-xl font-bold text-gray-900">
            Your cart is empty
          </h2>

          <p className="text-gray-500 text-sm mt-2">
            Add some delicious items from
            the menu.
          </p>

          <button
            type="button"
            onClick={() =>
              navigate(`/order/${token}`)
            }
            className="mt-6 w-full bg-gray-900 text-white py-3 rounded-xl font-semibold hover:bg-gray-800 transition"
          >
            Back to Menu
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-amber-50 pb-32">
      {/* HEADER */}

      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-gray-100 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(`/order/${token}`)
              }
              className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition"
            >
              ←
            </button>

            <div>
              <h1 className="text-xl font-bold text-gray-900">
                Your Cart
              </h1>

              <p className="text-sm text-gray-500">
                Review your order
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* CART CONTENT */}

      <main className="max-w-3xl mx-auto px-4 py-6">
        <div className="space-y-4">
          {cartItems.map(
            ({
              item,
              quantity,
            }) => {
              const itemTotal =
                Number(item.price) *
                quantity;

              const imageUrl =
                item.image_url
                  ? item.image_url.startsWith(
                      'http'
                    )
                    ? item.image_url
                    : `${SERVER_BASE}${item.image_url}`
                  : null;

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3 sm:p-4"
                >
                  <div className="flex gap-3 sm:gap-4">
                    {/* IMAGE */}

                    <div className="w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0 rounded-xl overflow-hidden bg-gray-100">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          onError={(event) => {
                            event.currentTarget.style.display =
                              'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-4xl">
                          🍽️
                        </div>
                      )}
                    </div>

                    {/* ITEM DETAILS */}

                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-gray-900 text-base sm:text-lg truncate">
                        {item.name}
                      </h3>

                      <p className="text-sm text-gray-500 mt-1">
                        ₹
                        {Number(
                          item.price
                        ).toFixed(2)}{' '}
                        each
                      </p>

                      {/* QUANTITY */}

                      <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center bg-gray-100 rounded-xl overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(
                                item.id,
                                quantity - 1
                              )
                            }
                            className="w-9 h-9 flex items-center justify-center text-lg font-bold hover:bg-gray-200 active:scale-90 transition"
                          >
                            −
                          </button>

                          <span className="w-9 text-center font-semibold">
                            {quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(
                                item.id,
                                quantity + 1
                              )
                            }
                            className="w-9 h-9 flex items-center justify-center text-lg font-bold hover:bg-gray-200 active:scale-90 transition"
                          >
                            +
                          </button>
                        </div>

                        {/* ITEM TOTAL */}

                        <span className="font-bold text-gray-900">
                          ₹
                          {itemTotal.toFixed(
                            2
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }
          )}
        </div>

        {/* ORDER SUMMARY */}

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mt-6">
          <h2 className="font-bold text-lg mb-4">
            Order Summary
          </h2>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between text-gray-500">
              <span>Items</span>

              <span>
                {cartItems.reduce(
                  (
                    total,
                    entry
                  ) =>
                    total +
                    entry.quantity,
                  0
                )}
              </span>
            </div>

            <div className="flex justify-between text-gray-500">
              <span>
                Subtotal
              </span>

              <span>
                ₹
                {totalAmount.toFixed(
                  2
                )}
              </span>
            </div>

            <div className="border-t pt-3 flex justify-between">
              <span className="font-bold text-lg">
                Total
              </span>

              <span className="font-bold text-lg">
                ₹
                {totalAmount.toFixed(
                  2
                )}
              </span>
            </div>
          </div>
        </div>

        {/* ERROR */}

        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
            {error}
          </div>
        )}
      </main>

      {/* PLACE ORDER BAR */}

      <div className="fixed bottom-0 left-0 right-0 z-30 p-4 bg-white/90 backdrop-blur-md border-t border-gray-100">
        <div className="max-w-3xl mx-auto">
          <button
            type="button"
            onClick={handlePlaceOrder}
            disabled={placing}
            className="w-full bg-gray-900 text-white rounded-2xl py-4 px-5 font-semibold flex items-center justify-between shadow-xl hover:bg-gray-800 active:scale-[0.99] transition disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span>
              {placing
                ? 'Placing Order...'
                : 'Place Order'}
            </span>

            <span>
              ₹
              {totalAmount.toFixed(
                2
              )}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
