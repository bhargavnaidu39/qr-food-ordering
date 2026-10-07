import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { getActiveOrders } from '../api';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

/*
 * Play a short notification sound for a new order.
 *
 * Web browsers may block audio until the user interacts
 * with the page. We therefore unlock the AudioContext
 * when the kitchen staff clicks/touches the page.
 */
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

  function playSound() {
    const ctx = getAudioContext();

    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().then(() => {
        playBeep(ctx);
      }).catch(() => {});
      return;
    }

    playBeep(ctx);
  }

  function playBeep(ctx) {
    const now = ctx.currentTime;

    /*
     * First beep
     */
    const oscillator1 = ctx.createOscillator();
    const gain1 = ctx.createGain();

    oscillator1.type = 'sine';
    oscillator1.frequency.setValueAtTime(880, now);

    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.exponentialRampToValueAtTime(0.25, now + 0.02);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    oscillator1.connect(gain1);
    gain1.connect(ctx.destination);

    oscillator1.start(now);
    oscillator1.stop(now + 0.25);


    /*
     * Second beep
     */
    const oscillator2 = ctx.createOscillator();
    const gain2 = ctx.createGain();

    oscillator2.type = 'sine';
    oscillator2.frequency.setValueAtTime(1175, now + 0.18);

    gain2.gain.setValueAtTime(0.0001, now + 0.18);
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

  return {
    playSound,
    unlockAudio,
  };
}


/**
 * Loads active orders on mount via REST.
 *
 * Then keeps the kitchen board live using Socket.io.
 *
 * When a NEW customer order arrives:
 *
 *     order:new
 *          ↓
 *     notification sound
 *          ↓
 *     order added to kitchen
 */
export function useKitchenOrders(restaurantId) {
  const [orders, setOrders] = useState([]);
  const [connected, setConnected] = useState(false);

  const socketRef = useRef(null);
  const soundRef = useRef(null);

  useEffect(() => {
    if (!restaurantId) return;

    let cancelled = false;

    /*
     * Create notification sound once.
     */
    soundRef.current = createNotificationSound();

    /*
     * Unlock browser audio after kitchen staff
     * interacts with the page.
     */
    const unlockAudio = () => {
      soundRef.current?.unlockAudio();
    };

    document.addEventListener('click', unlockAudio);
    document.addEventListener('touchstart', unlockAudio);

    /*
     * Load existing active orders.
     *
     * This makes sure refreshing the kitchen screen
     * doesn't remove currently active orders.
     */
    getActiveOrders(restaurantId)
      .then(({ data }) => {
        if (!cancelled) {
          setOrders(data);
        }
      })
      .catch((err) => {
        console.error(
          'Failed to load active kitchen orders:',
          err
        );
      });


    /*
     * Connect Socket.io
     */
    const socket = io(SOCKET_URL);

    socketRef.current = socket;


    /*
     * Join this restaurant's kitchen room.
     */
    const staffToken = localStorage.getItem('staffToken');
    socket.on('connect', () => {
      socket.emit('join:kitchen', {
        restaurantId,
        token: staffToken,
      });
    });


    /*
     * Socket connected
     */
    socket.on('connect', () => {
      setConnected(true);

      console.log(
        'Kitchen Socket connected:',
        socket.id
      );
    });


    /*
     * Socket disconnected
     */
    socket.on('disconnect', () => {
      setConnected(false);

      console.log('Kitchen Socket disconnected');
    });


    /*
     * =====================================================
     * NEW ORDER
     * =====================================================
     *
     * Customer places order
     *
     * Backend emits:
     *
     *     order:new
     *
     * Kitchen receives it here.
     */
    socket.on('order:new', (order) => {

      console.log(
        '🔔 New order received:',
        order
      );


      /*
       * Play notification sound
       */
      soundRef.current?.playSound();


      /*
       * Add order to kitchen display.
       *
       * Prevent duplicates in case the same event
       * is accidentally received twice.
       */
      setOrders((prev) => {

        const alreadyExists = prev.some(
          (existingOrder) =>
            existingOrder.id === order.id
        );

        if (alreadyExists) {
          return prev;
        }

        return [...prev, order];
      });
    });


    /*
     * =====================================================
     * ORDER STATUS
     * =====================================================
     */
    socket.on('order:status', (updated) => {

  console.log('🔄 ORDER STATUS SOCKET RECEIVED:', updated);

  setOrders((prev) => {

    if (
      updated.status === 'served' ||
      updated.status === 'cancelled'
    ) {
      return prev.filter(
        (order) => order.id !== updated.id
      );
    }

    return prev.map((order) =>
      order.id === updated.id
        ? {
            ...order,
            ...updated,
          }
        : order
    );
  });
});


    /*
     * =====================================================
     * ORDER ITEM STATUS
     * =====================================================
     */
 socket.on(
  'order:item-status',
  (data) => {
    const updatedItem = data.item;

    setOrders((prev) =>
      prev.map((order) =>
        order.id === data.order_id
          ? {
              ...order,
              items: order.items.map((item) =>
                item.id === updatedItem.id
                  ? updatedItem
                  : item
              ),
            }
          : order
      )
    );
  }
);

    /*
     * =====================================================
     * CLEANUP
     * =====================================================
     */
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

      socket.off('connect');
      socket.off('disconnect');
      socket.off('order:new');
      socket.off('order:status');
      socket.off('order:item-status');

      socket.disconnect();

      socketRef.current = null;
      soundRef.current = null;
    };

  }, [restaurantId]);


  /*
   * Oldest orders first.
   */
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
