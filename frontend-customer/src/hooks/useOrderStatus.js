import {
  useEffect,
  useState,
} from 'react';

import { io } from 'socket.io-client';

import { getOrder } from '../api';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  'https://qr-food-backend-d54u.onrender.com';

export function useOrderStatus(
  tableId,
  orderId,
  sessionToken
) {
  const [orderStatus, setOrderStatus] =
    useState(null);

  const [paymentStatus, setPaymentStatus] =
    useState(null);

  const [paymentMethod, setPaymentMethod] =
    useState(null);

  const [paidAt, setPaidAt] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  useEffect(() => {
    if (
      !tableId ||
      !orderId ||
      !sessionToken
    ) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    // ==========================================
    // INITIAL DATABASE LOAD
    // ==========================================

    async function fetchOrder() {
      try {
        const { data } =
          await getOrder(
            orderId,
            sessionToken
          );

        if (cancelled) return;

        setOrderStatus(data.status);

        setPaymentStatus(
          data.payment_status
        );

        setPaymentMethod(
          data.payment_method
        );

        setPaidAt(
          data.paid_at
        );
      } catch (err) {
        console.error(
          'Failed to fetch order:',
          err
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchOrder();

    // ==========================================
    // SOCKET CONNECTION
    // ==========================================

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log(
        'Customer socket connected:',
        socket.id
      );

      socket.emit(
        'join:table',
        {
          tableId,
          sessionToken,
        }
      );
    });

    socket.on(
      'connect_error',
      (error) => {
        console.error(
          'Customer socket connection error:',
          error.message
        );
      }
    );

    // ==========================================
    // ORDER STATUS UPDATE
    // ==========================================

    socket.on(
      'order:status',
      (updatedOrder) => {
        if (
          String(updatedOrder.id) !==
          String(orderId)
        ) {
          return;
        }

        setOrderStatus(
          updatedOrder.status
        );

        if (
          updatedOrder.payment_status
        ) {
          setPaymentStatus(
            updatedOrder.payment_status
          );
        }

        if (
          updatedOrder.payment_method
        ) {
          setPaymentMethod(
            updatedOrder.payment_method
          );
        }

        if (
          updatedOrder.paid_at
        ) {
          setPaidAt(
            updatedOrder.paid_at
          );
        }
      }
    );

    // ==========================================
    // PAYMENT UPDATE
    // ==========================================

    socket.on(
      'payment:updated',
      (updatedOrder) => {
        console.log(
          'Payment update received:',
          updatedOrder
        );

        if (
          String(updatedOrder.id) !==
          String(orderId)
        ) {
          return;
        }

        setPaymentStatus(
          updatedOrder.payment_status
        );

        setPaymentMethod(
          updatedOrder.payment_method
        );

        setPaidAt(
          updatedOrder.paid_at
        );
      }
    );

    // ==========================================
    // CLEANUP
    // ==========================================

    return () => {
      cancelled = true;

      socket.off('connect');
      socket.off('connect_error');
      socket.off('order:status');
      socket.off('payment:updated');

      socket.disconnect();
    };
  }, [
    tableId,
    orderId,
    sessionToken,
  ]);

  return {
    orderStatus,
    paymentStatus,
    paymentMethod,
    paidAt,
    loading,
  };
}
