import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { getActiveOrders } from '../api';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  'https://qr-food-backend-d54u.onrender.com';

// --------------------------------------------------
// Notification sound
// --------------------------------------------------

function createNotificationSound() {
  let audioContext = null;

  function getAudioContext() {
    if (!audioContext) {
      const AudioContext =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContext) {
        return null;
      }

      audioContext = new AudioContext();
    }

    return audioContext;
  }

  function unlockAudio() {
    const ctx = getAudioContext();

    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function playBeep(ctx) {
    const now = ctx.currentTime;

    // First beep
    const oscillator1 = ctx.createOscillator();
    const gain1 = ctx.createGain();

    oscillator1.type = 'sine';
    oscillator1.frequency.setValueAtTime(880, now);

    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.exponentialRampToValueAtTime(
      0.25,
      now + 0.02
    );
    gain1.gain.exponentialRampToValueAtTime(
      0.0001,
      now + 0.25
    );

    oscillator1.connect(gain1);
    gain1.connect(ctx.destination);

    oscillator1.start(now);
    oscillator1.stop(now + 0.25);

    // Second beep
    const oscillator2 = ctx.createOscillator();
    const gain2 = ctx.createGain();

    oscillator2.type = 'sine';
    oscillator2.frequency.setValueAtTime(
      1175,
      now + 0.18
    );

    gain2.gain.setValueAtTime(
      0.0001,
      now + 0.18
    );
    gain2.gain.exponentialRampToValueAtTime(
      0.25,
      now + 0.20
    );
    gain2.gain.exponentialRampToValueAtTime(
      0.0001,
      now + 0.45
    );

    oscillator2.connect(gain2);
    gain2.connect(ctx.destination);

    oscillator2.start(now + 0.18);
    oscillator2.stop(now + 0.45);
  }

  function playSound() {
    const ctx = getAudioContext();

    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          playBeep(ctx);
        })
        .catch(() => {});

      return;
    }

    playBeep(ctx);
  }

  return {
    unlockAudio,
    playSound,
  };
}

// --------------------------------------------------
// Kitchen orders hook
// --------------------------------------------------

export function useKitchenOrders(restaurantId) {
  const [orders, setOrders] = useState([]);
  const [connected, setConnected] = useState(false);

  const soundRef = useRef(null);

  useEffect(() => {
    if (!restaurantId) {
      return;
    }

    let cancelled = false;

    // --------------------------------------------------
    // Initialize notification sound
    // --------------------------------------------------

    soundRef.current = createNotificationSound();

    const unlockAudio = () => {
      soundRef.current?.unlockAudio();
    };

    document.addEventListener(
      'click',
      unlockAudio
    );

    document.addEventListener(
      'touchstart',
      unlockAudio
    );

    // --------------------------------------------------
    // Load existing active orders
    // --------------------------------------------------

    getActiveOrders(restaurantId)
      .then(({ data }) => {
        if (!cancelled) {
          setOrders(
            Array.isArray(data) ? data : []
          );
        }
      })
      .catch((error) => {
        console.error(
          'Failed to load active kitchen orders:',
          error
        );
      });

    // --------------------------------------------------
    // Get authenticated staff token
    // --------------------------------------------------

    const staffToken =
      localStorage.getItem('staffToken');

    if (!staffToken) {
      console.error(
        'Kitchen authentication token not found.'
      );

      return () => {
        document.removeEventListener(
          'click',
          unlockAudio
        );

        document.removeEventListener(
          'touchstart',
          unlockAudio
        );

        soundRef.current = null;
      };
    }

    // --------------------------------------------------
    // Socket.io connection
    // --------------------------------------------------

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });

    // --------------------------------------------------
    // Socket connected
    // --------------------------------------------------

    const handleConnect = () => {
      setConnected(true);

      console.log(
        'Kitchen Socket connected:',
        socket.id
      );

      socket.emit('join:kitchen', {
        restaurantId,
        token: staffToken,
      });
    };

    // --------------------------------------------------
    // Socket disconnected
    // --------------------------------------------------

    const handleDisconnect = () => {
      setConnected(false);

      console.log(
        'Kitchen Socket disconnected'
      );
    };

    // --------------------------------------------------
    // Socket connection error
    // --------------------------------------------------

    const handleConnectError = (error) => {
      setConnected(false);

      console.error(
        'Kitchen Socket connection error:',
        error.message
      );
    };

    // --------------------------------------------------
    // New order
    // --------------------------------------------------

    const handleNewOrder = (order) => {
      console.log(
        'New order received:',
        order
      );

      // Play notification
      soundRef.current?.playSound();

      setOrders((prevOrders) => {
        const alreadyExists =
          prevOrders.some(
            (existingOrder) =>
              existingOrder.id === order.id
          );

        if (alreadyExists) {
          return prevOrders;
        }

        return [
          ...prevOrders,
          order,
        ];
      });
    };

    // --------------------------------------------------
    // Order status update
    // --------------------------------------------------

    const handleOrderStatus = (updatedOrder) => {
      console.log(
        'Order status updated:',
        updatedOrder
      );

      setOrders((prevOrders) => {
        // Remove completed/cancelled orders
        if (
          updatedOrder.status === 'served' ||
          updatedOrder.status === 'cancelled'
        ) {
          return prevOrders.filter(
            (order) =>
              order.id !== updatedOrder.id
          );
        }

        // Update existing order
        return prevOrders.map((order) =>
          order.id === updatedOrder.id
            ? {
                ...order,
                ...updatedOrder,
              }
            : order
        );
      });
    };

    // --------------------------------------------------
    // Order item status update
    // --------------------------------------------------

    const handleItemStatus = (data) => {
      const updatedItem = data?.item;

      if (!updatedItem) {
        return;
      }

      setOrders((prevOrders) =>
        prevOrders.map((order) => {
          if (
            order.id !== data.order_id
          ) {
            return order;
          }

          return {
            ...order,
            items: Array.isArray(order.items)
              ? order.items.map((item) =>
                  item.id === updatedItem.id
                    ? updatedItem
                    : item
                )
              : order.items,
          };
        })
      );
    };

    // --------------------------------------------------
    // Register socket listeners
    // --------------------------------------------------

    socket.on(
      'connect',
      handleConnect
    );

    socket.on(
      'disconnect',
      handleDisconnect
    );

    socket.on(
      'connect_error',
      handleConnectError
    );

    socket.on(
      'order:new',
      handleNewOrder
    );

    socket.on(
      'order:status',
      handleOrderStatus
    );

    socket.on(
      'order:item-status',
      handleItemStatus
    );

    // --------------------------------------------------
    // Cleanup
    // --------------------------------------------------

    return () => {
      cancelled = true;

      document.removeEventListener(
        'click',
        unlockAudio
      );

      document.removeEventListener(
        'touchstart',
        unlockAudio
      );

      socket.off(
        'connect',
        handleConnect
      );

      socket.off(
        'disconnect',
        handleDisconnect
      );

      socket.off(
        'connect_error',
        handleConnectError
      );

      socket.off(
        'order:new',
        handleNewOrder
      );

      socket.off(
        'order:status',
        handleOrderStatus
      );

      socket.off(
        'order:item-status',
        handleItemStatus
      );

      socket.disconnect();

      setConnected(false);
      soundRef.current = null;
    };
  }, [restaurantId]);

  // --------------------------------------------------
  // Sort oldest orders first
  // --------------------------------------------------

  const sortedOrders = [...orders].sort(
    (a, b) =>
      new Date(a.created_at) -
      new Date(b.created_at)
  );

  return {
    orders: sortedOrders,
    connected,
  };
}
