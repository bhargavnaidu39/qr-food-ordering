import { useEffect, useState } from 'react';
import { socket } from '../socket';

export default function useOrderStatus({
  orderId,
  tableId,
  sessionToken,
}) {
  const [orderStatus, setOrderStatus] = useState(null);
  const [itemStatuses, setItemStatuses] = useState({});

  useEffect(() => {
    if (!orderId || !tableId || !sessionToken) {
      return;
    }

    const joinTable = () => {
      socket.emit('join:table', {
        tableId,
        sessionToken,
      });
    };

    if (socket.connected) {
      joinTable();
    }

    socket.on('connect', joinTable);

    const handleOrderStatus = (order) => {
      if (String(order?.id) !== String(orderId)) {
        return;
      }

      if (order.status) {
        setOrderStatus(order.status);
      }
    };

    const handleItemStatus = (payload) => {
      if (String(payload?.order_id) !== String(orderId)) {
        return;
      }

      const item = payload?.item;

      const status =
        item?.item_status ||
        item?.status;

      if (!item?.id || !status) {
        return;
      }

      setItemStatuses((previous) => ({
        ...previous,
        [item.id]: status,
      }));
    };

    socket.on('order:status', handleOrderStatus);
    socket.on('order:item-status', handleItemStatus);

    return () => {
      socket.off('connect', joinTable);
      socket.off('order:status', handleOrderStatus);
      socket.off('order:item-status', handleItemStatus);
    };
  }, [orderId, tableId, sessionToken]);

  return {
    orderStatus,
    itemStatuses,
  };
}
