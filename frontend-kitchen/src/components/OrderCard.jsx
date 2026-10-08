import { useState } from 'react';
import { updateOrderStatus, updateItemStatus } from '../api';

const NEXT_STATUS = {
  placed: 'accepted',
  accepted: 'preparing',
  preparing: 'ready',
  ready: 'served',
};

const NEXT_ITEM_STATUS = {
  pending: 'preparing',
  preparing: 'ready',
  ready: 'served',
};

const NEXT_ITEM_LABEL = {
  pending: 'Start preparing',
  preparing: 'Mark ready',
  ready: 'Mark served',
};

const NEXT_LABEL = {
  placed: 'Accept order',
  accepted: 'Start preparing',
  preparing: 'Mark ready',
  ready: 'Mark served',
};

const STATUS_COLORS = {
  placed: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  accepted: 'bg-blue-100 text-blue-800 border-blue-300',
  preparing: 'bg-orange-100 text-orange-800 border-orange-300',
  ready: 'bg-green-100 text-green-800 border-green-300',
};

// Elapsed time matters a lot on a kitchen floor — flag orders sitting too
// long so nothing quietly falls behind during a rush.
function minutesAgo(timestamp) {
  return Math.floor((Date.now() - new Date(timestamp)) / 60000);
}

export default function OrderCard({ order }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const elapsed = minutesAgo(order.created_at);
  const isLate = elapsed >= 15 && order.status !== 'ready';

  async function handleAdvanceOrder() {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    try {
      setBusy(true);
      setError('');
      await updateOrderStatus(order.id, next);
    } catch (err) {
      setError(err?.response?.data?.error || 'Unable to update order status.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!confirm(`Cancel order #${order.id}?`)) return;
    try {
      setBusy(true);
      setError('');
      await updateOrderStatus(order.id, 'cancelled');
    } catch (err) {
      setError(err?.response?.data?.error || 'Unable to cancel order.');
    } finally {
      setBusy(false);
    }
  }

  async function handleItemToggle(item) {
    const next = NEXT_ITEM_STATUS[item.item_status];
    if (!next) return;
    try {
      setBusy(true);
      setError('');
      await updateItemStatus(item.id, next);
    } catch (err) {
      setError(err?.response?.data?.error || 'Unable to update item status.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`rounded-xl border-2 p-4 flex flex-col gap-3 bg-white
        ${isLate ? 'border-red-400' : 'border-gray-200'}`}
    >
      <div className="flex justify-between items-start">
        <div>
          <h3 className="font-semibold">Order #{order.id}</h3>
          <p className="text-sm text-gray-500">Table {order.table_number || order.table_id}</p>
        </div>
        <div className="text-right">
          <span
            className={`text-xs font-medium px-2 py-1 rounded-full border ${STATUS_COLORS[order.status]}`}
          >
            {order.status}
          </span>
          <p className={`text-xs mt-1 ${isLate ? 'text-red-600 font-semibold' : 'text-gray-400'}`}>
            {elapsed}m ago
          </p>
        </div>
      </div>

      <ul className="space-y-1.5">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between items-center text-sm">
            <span>
              {item.quantity}× {item.name}
              {item.notes && <span className="text-gray-400 italic"> — {item.notes}</span>}
            </span>
            <button
              onClick={() => handleItemToggle(item)}
                  disabled={busy}
              className={`text-xs px-2 py-0.5 rounded-full border
                ${item.item_status === 'ready'
                  ? 'bg-green-100 text-green-700 border-green-300'
                  : item.item_status === 'preparing'
                  ? 'bg-orange-100 text-orange-700 border-orange-300'
                  : 'bg-gray-100 text-gray-500 border-gray-300'}`}
            >
              {NEXT_ITEM_LABEL[item.item_status] || item.item_status}
            </button>
          </li>
        ))}
      </ul>

      {order.special_notes && (
        <p className="text-sm bg-yellow-50 border border-yellow-200 rounded p-2">
          Note: {order.special_notes}
        </p>
      )}

      <div className="flex gap-2 mt-1">
        {NEXT_STATUS[order.status] && (
          <button
            onClick={handleAdvanceOrder}
          disabled={busy}
            className="flex-1 bg-black text-white rounded-lg py-2 text-sm font-medium"
          >
            {NEXT_LABEL[order.status]}
          </button>
        )}
        <button
          onClick={handleCancel}
          disabled={busy}
          className="px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
