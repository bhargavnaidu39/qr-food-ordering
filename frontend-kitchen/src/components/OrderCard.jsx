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
  const isLate = elapsed >= 15 && !['ready', 'served', 'cancelled'].includes(order.status);
  const canCancel = ['placed', 'accepted', 'preparing'].includes(order.status);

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
      className={`group flex flex-col gap-4 rounded-2xl border bg-white/95 p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-xl
        ${isLate ? 'border-red-300 ring-1 ring-red-100' : 'border-slate-200 hover:border-orange-200'}`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-extrabold tracking-tight text-slate-900">Order #{order.id}</h3>
          <p className="mt-1 inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
            <span aria-hidden="true">▦</span> Table {order.table_number || order.table_id}
          </p>
        </div>
        <div className="text-right">
          <span
            className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold capitalize shadow-sm ${STATUS_COLORS[order.status] || 'border-slate-200 bg-slate-100 text-slate-700'}`}
          >
            {order.status}
          </span>
          <p className={`text-xs mt-1 ${isLate ? 'text-red-600 font-semibold' : 'text-gray-400'}`}>
            {elapsed}m ago
          </p>
        </div>
      </div>

      <ul className="space-y-2">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1 font-medium text-slate-800">
              <span className="mr-1 inline-flex min-w-7 items-center justify-center rounded-md bg-white px-1.5 py-0.5 text-xs font-extrabold text-orange-700 shadow-sm">{item.quantity}×</span>
              {item.name}
              {item.notes && <span className="block pt-1 text-xs italic text-slate-500">{item.notes}</span>}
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
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          <span className="font-bold">Kitchen note:</span> {order.special_notes}
        </p>
      )}

      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {NEXT_STATUS[order.status] && (
          <button
            onClick={handleAdvanceOrder}
          disabled={busy}
            className="kitchen-button flex-1 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-100 transition hover:from-orange-600 hover:to-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {NEXT_LABEL[order.status]}
          </button>
        )}
        {canCancel && (
          <button
            onClick={handleCancel}
            disabled={busy}
            className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel order
          </button>
        )}
      </div>
    </div>
  );
}
