import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useAuth } from '../context/AuthContext';

import {
  listTables,
  createTable,
  toggleTableStatus,
} from '../api';

const CUSTOMER_URL = (
  import.meta.env.VITE_CUSTOMER_URL ||
  'https://qr-food-customer.onrender.com'
).replace(/\/$/, '');

export default function TablesPage() {
  const { staff } = useAuth();

  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);

  const [tableNumber, setTableNumber] =
    useState('');

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState('');

  const [newlyCreated, setNewlyCreated] =
    useState(null);

  const [selectedQR, setSelectedQR] =
    useState(null);

  const [updatingTableId, setUpdatingTableId] =
    useState(null);

  // ==========================================
  // LOAD TABLES
  // ==========================================

  async function loadTables() {
    if (!staff?.restaurantId) {
      return;
    }

    try {
      setLoading(true);
      setError('');

      const { data } = await listTables(
        staff.restaurantId
      );

      setTables(data);
    } catch (err) {
      console.error(
        'Failed to load tables:',
        err
      );

      setError(
        err.response?.data?.error ||
          'Failed to load tables.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTables();
  }, [staff?.restaurantId]);

  // ==========================================
  // CREATE TABLE
  // ==========================================

  async function handleCreate(e) {
    e.preventDefault();

    if (!staff?.restaurantId) {
      setError(
        'Restaurant information is missing.'
      );
      return;
    }

    if (!tableNumber.trim()) {
      setError(
        'Please enter a table number.'
      );
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      setNewlyCreated(null);

      const { data } = await createTable({
        restaurantId:
          staff.restaurantId,

        tableNumber:
          tableNumber.trim(),
      });

      setNewlyCreated(data);
      setTableNumber('');

      await loadTables();
    } catch (err) {
      console.error(
        'Create table error:',
        err
      );

      setError(
        err.response?.data?.error ||
          'Failed to create table.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // TOGGLE TABLE STATUS
  // ==========================================

  async function handleToggleStatus(table) {
    const action = table.is_active
      ? 'make this table inactive'
      : 'activate this table';

    const confirmed = window.confirm(
      `Are you sure you want to ${action}?`
    );

    if (!confirmed) {
      return;
    }

    try {
      setUpdatingTableId(table.id);
      setError('');

      const { data } =
        await toggleTableStatus(
          table.id
        );

      setTables((currentTables) =>
        currentTables.map(
          (currentTable) =>
            currentTable.id === data.id
              ? {
                  ...currentTable,
                  ...data,
                }
              : currentTable
        )
      );
    } catch (err) {
      console.error(
        'Toggle table status error:',
        err
      );

      setError(
        err.response?.data?.error ||
          'Failed to update table status.'
      );
    } finally {
      setUpdatingTableId(null);
    }
  }

  // ==========================================
  // VIEW QR
  // ==========================================

  async function handleViewQR(table) {
    try {
      setError('');

      const customerUrl =
        CUSTOMER_URL.replace(/\/$/, '');

      const orderingUrl =
        `${customerUrl}/#/order/${table.qr_token}`;

      const qrDataUrl =
        await QRCode.toDataURL(
          orderingUrl,
          {
            width: 512,
            margin: 2,
          }
        );

      setSelectedQR({
        ...table,
        orderingUrl,
        qrDataUrl,
      });
    } catch (err) {
      console.error(
        'QR generation error:',
        err
      );

      setError(
        'Failed to generate QR code.'
      );
    }
  }

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

      {/* =====================================
          TABLE LIST
      ====================================== */}

      <div className="lg:col-span-2">

        <h2 className="font-semibold mb-3">
          Tables
        </h2>

        {loading ? (
          <p className="text-gray-400">
            Loading…
          </p>
        ) : (
          <div className="bg-white rounded-xl divide-y">

            {tables.map((table) => (
              <div
                key={table.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >

                {/* TABLE INFO */}

                <div>
                  <div className="flex items-center gap-3">

                    <p className="font-medium">
                      Table {table.table_number}
                    </p>

                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        table.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {table.is_active
                        ? 'Active'
                        : 'Inactive'}
                    </span>

                  </div>
                </div>

                {/* ACTIONS */}

                <div className="flex items-center gap-2">

                  <button
                    type="button"
                    onClick={() =>
                      handleViewQR(table)
                    }
                    className="px-3 py-2 rounded-lg border text-sm font-medium hover:bg-gray-50"
                  >
                    View QR
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleToggleStatus(
                        table
                      )
                    }
                    disabled={
                      updatingTableId ===
                      table.id
                    }
                    className={`px-3 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50 ${
                      table.is_active
                        ? 'bg-red-600 hover:bg-red-700'
                        : 'bg-green-600 hover:bg-green-700'
                    }`}
                  >
                    {updatingTableId ===
                    table.id
                      ? 'Updating…'
                      : table.is_active
                      ? 'Make Inactive'
                      : 'Activate'}
                  </button>

                </div>
              </div>
            ))}

            {tables.length === 0 && (
              <p className="p-4 text-gray-400 text-sm">
                No tables yet — add one.
              </p>
            )}

          </div>
        )}
      </div>

      {/* =====================================
          ADD TABLE
      ====================================== */}

      <div>

        <h2 className="font-semibold mb-3">
          Add table
        </h2>

        <form
          onSubmit={handleCreate}
          className="bg-white rounded-xl p-4 space-y-3"
        >

          <input
            placeholder="Table number (e.g. 12)"
            value={tableNumber}
            onChange={(e) =>
              setTableNumber(
                e.target.value
              )
            }
            className="w-full border rounded-lg px-3 py-2 text-sm"
            required
          />

          {error && (
            <p className="text-red-600 text-xs">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-black text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50"
          >
            {submitting
              ? 'Creating…'
              : 'Create table + QR code'}
          </button>

        </form>

        {/* NEWLY CREATED QR */}

        {newlyCreated && (
          <div className="bg-white rounded-xl p-4 mt-4 text-center">

            <p className="text-sm font-medium mb-2">
              Table {newlyCreated.table_number}
            </p>

            <img
              src={newlyCreated.qrDataUrl}
              alt={`QR code for table ${newlyCreated.table_number}`}
              className="mx-auto w-40 h-40"
            />

            <p className="text-xs text-gray-400 mt-2 break-all">
              {newlyCreated.orderingUrl}
            </p>

            <a
              href={newlyCreated.qrDataUrl}
              download={`table-${newlyCreated.table_number}-qr.png`}
              className="inline-block mt-3 text-sm underline"
            >
              Download QR code
            </a>

          </div>
        )}

      </div>

      {/* =====================================
          QR MODAL
      ====================================== */}

      {selectedQR && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onClick={() =>
            setSelectedQR(null)
          }
        >

          <div
            className="bg-white rounded-2xl p-6 w-full max-w-sm text-center shadow-xl"
            onClick={(e) =>
              e.stopPropagation()
            }
          >

            <h2 className="text-xl font-bold">
              Table {selectedQR.table_number}
            </h2>

            <p className="text-sm text-gray-500 mt-1">
              Scan this QR code to open the menu
            </p>

            <img
              src={selectedQR.qrDataUrl}
              alt={`QR code for table ${selectedQR.table_number}`}
              className="w-64 h-64 mx-auto mt-5"
            />

            <p className="text-xs text-gray-400 mt-3 break-all">
              {selectedQR.orderingUrl}
            </p>

            <div className="flex gap-2 mt-5">

              <a
                href={selectedQR.qrDataUrl}
                download={`table-${selectedQR.table_number}-qr.png`}
                className="flex-1 bg-black text-white py-2 rounded-lg text-sm font-medium"
              >
                Download
              </a>

              <button
                type="button"
                onClick={() =>
                  setSelectedQR(null)
                }
                className="flex-1 border py-2 rounded-lg text-sm font-medium"
              >
                Close
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}
