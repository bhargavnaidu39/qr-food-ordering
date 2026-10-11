import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getAnalytics,
  downloadRestaurantReport,
} from '../api';

const STATUS_CONFIG = {
  placed: {
    label: 'Placed',
    icon: '🟡',
    bg: 'bg-yellow-50',
    text: 'text-yellow-700',
    border: 'border-yellow-200',
  },
  accepted: {
    label: 'Accepted',
    icon: '🔵',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
  },
  preparing: {
    label: 'Preparing',
    icon: '🟠',
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
  },
  ready: {
    label: 'Ready',
    icon: '🟢',
    bg: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200',
  },
  served: {
    label: 'Served',
    icon: '✅',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    icon: '🔴',
    bg: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-200',
  },
};

function formatMinutes(seconds) {
  const value = Number(seconds || 0);

  if (value < 60) {
    return `${Math.round(value)} sec`;
  }

  return `${Math.round(value / 60)} min`;
}

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function StatCard({
  icon,
  title,
  value,
  subtitle,
  gradient,
}) {
  return (
    <div
      className={`
        relative overflow-hidden rounded-2xl p-5 text-white
        shadow-lg transition-all duration-300
        hover:-translate-y-1 hover:shadow-xl
        ${gradient}
      `}
    >
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />

      <div className="relative">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-white/80">
            {title}
          </span>

          <span className="text-2xl">
            {icon}
          </span>
        </div>

        <div className="mt-3 text-3xl font-bold">
          {value}
        </div>

        <p className="mt-1 text-sm text-white/75">
          {subtitle}
        </p>
      </div>
    </div>
  );
}

function LoadingCard() {
  return (
    <div className="h-36 animate-pulse rounded-2xl bg-white shadow-sm">
      <div className="p-5">
        <div className="h-4 w-24 rounded bg-gray-200" />
        <div className="mt-5 h-8 w-32 rounded bg-gray-200" />
        <div className="mt-3 h-3 w-20 rounded bg-gray-200" />
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const { staff } = useAuth();

  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAnalytics() {
    setLoading(true);
    setError('');

    try {
      const { data: result } = await getAnalytics(
        staff.restaurantId,
        days
      );

      setData(result);
    } catch (err) {
      console.error('Analytics error:', err);

      setError(
        err.response?.data?.error ||
          'Failed to load analytics.'
      );
    } finally {
      setLoading(false);
    }
  }
async function handleDownloadReport() {
  try {
    const response = await downloadRestaurantReport(
      staff.restaurantId,
      days
    );

    const blob = new Blob(
      [response.data],
      {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }
    );

    const url = window.URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download = `restaurant-report-${days}days.xlsx`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    window.URL.revokeObjectURL(url);
  } catch (err) {
    console.error(
      'Report download error:',
      err
    );

    alert(
      err.response?.data?.error ||
      'Failed to download report.'
    );
  }
}

  useEffect(() => {
    loadAnalytics();
  }, [days]);

  const totals = data?.totals || {
    total_orders: 0,
    paid_orders: 0,
    pending_payments: 0,
    total_revenue: 0,
    avg_accept_seconds: 0,
    avg_prep_seconds: 0,
  };

  const byStatus = data?.byStatus || [];
  const byDay = data?.byDay || [];

  const statusMap = {};

  byStatus.forEach((item) => {
    statusMap[item.status] = Number(item.count);
  });

  const maxDailyOrders =
    byDay.length > 0
      ? Math.max(
          ...byDay.map((day) => Number(day.count || 0)),
          1
        )
      : 1;

  return (
    <div className="space-y-8">

      {/* HEADER */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

        <div>
          <p className="text-sm font-medium text-indigo-600">
            Restaurant Management
          </p>

          <h1 className="mt-1 text-3xl font-bold text-gray-900">
            Dashboard
          </h1>

          <p className="mt-1 text-gray-500">
            Welcome back, {staff?.name || 'Administrator'} 👋
          </p>
        </div>

        <div className="flex items-center gap-3">

          <button
            onClick={loadAnalytics}
            disabled={loading}
            className="
              rounded-xl border border-gray-200 bg-white
              px-4 py-2.5 text-sm font-medium text-gray-700
              shadow-sm transition
              hover:bg-gray-50
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            {loading ? 'Refreshing...' : '↻ Refresh'}
          </button>

          <select
            value={days}
            onChange={(e) =>
              setDays(Number(e.target.value))
            }
            className="
              rounded-xl border border-gray-200 bg-white
              px-4 py-2.5 text-sm font-medium
              text-gray-700 shadow-sm outline-none
              focus:border-indigo-500
              focus:ring-2 focus:ring-indigo-200
            "
          >
            <option value={1}>Last 24 hours</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          <button
  type="button"
  onClick={handleDownloadReport}
  className="
           rounded-xl bg-indigo-600
            px-4 py-2.5
           text-sm font-medium text-white
           shadow-sm transition
          hover:bg-indigo-700
          "
    >
      📥 Download Report
     </button>
        </div>

      </div>

      {/* ERROR */}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
          <span>{error}</span>

          <button
            onClick={loadAnalytics}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* STAT CARDS */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <LoadingCard />
          <LoadingCard />
          <LoadingCard />
          <LoadingCard />
          <LoadingCard />
          <LoadingCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">

          <StatCard
            icon="🛒"
            title="Total Orders"
            value={Number(
              totals.total_orders || 0
            ).toLocaleString('en-IN')}
            subtitle="Orders received"
            gradient="bg-gradient-to-br from-indigo-500 to-purple-600"
          />

          <StatCard
            icon="💰"
            title="Collected Revenue"
            value={formatCurrency(
              totals.total_revenue
            )}
            subtitle="Paid orders only"
            gradient="bg-gradient-to-br from-emerald-500 to-teal-600"
          />

          <StatCard
            icon="✅"
            title="Paid Orders"
            value={Number(
              totals.paid_orders || 0
            ).toLocaleString('en-IN')}
            subtitle="Successfully collected"
            gradient="bg-gradient-to-br from-sky-500 to-blue-600"
          />

          <StatCard
            icon="🧾"
            title="Pending Payments"
            value={Number(
              totals.pending_payments || 0
            ).toLocaleString('en-IN')}
            subtitle="Awaiting payment"
            gradient="bg-gradient-to-br from-amber-500 to-orange-600"
          />

          <StatCard
            icon="⚡"
            title="Avg. Acceptance"
            value={formatMinutes(
              totals.avg_accept_seconds
            )}
            subtitle="Time to accept order"
            gradient="bg-gradient-to-br from-blue-500 to-cyan-600"
          />

          <StatCard
            icon="🔥"
            title="Avg. Preparation"
            value={formatMinutes(
              totals.avg_prep_seconds
            )}
            subtitle="Time to prepare order"
            gradient="bg-gradient-to-br from-orange-500 to-pink-600"
          />

        </div>
      )}

      {/* MAIN CONTENT */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

        {/* DAILY ORDERS */}
        <div className="xl:col-span-2 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">

          <div className="flex items-center justify-between">

            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Orders Overview
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Daily order activity
              </p>
            </div>

            <div className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-600">
              {days === 1
                ? '24 Hours'
                : `${days} Days`}
            </div>

          </div>

          <div className="mt-8">

            {byDay.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-gray-400">
                <div className="text-center">
                  <div className="text-4xl">
                    📊
                  </div>

                  <p className="mt-3">
                    No order data available
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex h-64 items-end gap-3 overflow-x-auto pb-8">

                {byDay.map((day) => {

                  const count = Number(
                    day.count || 0
                  );

                  const height =
                    (count / maxDailyOrders) * 100;

                  const date = new Date(
                    day.day
                  );

                  const label =
                    date.toLocaleDateString(
                      'en-IN',
                      {
                        day: 'numeric',
                        month: 'short',
                      }
                    );

                  return (
                    <div
                      key={day.day}
                      className="flex h-full min-w-[48px] flex-1 flex-col items-center justify-end"
                    >

                      <span className="mb-2 text-xs font-semibold text-gray-600">
                        {count}
                      </span>

                      <div
                        className="
                          group relative w-full max-w-[48px]
                          rounded-t-xl
                          bg-gradient-to-t
                          from-indigo-600
                          to-purple-400
                          transition-all duration-500
                          hover:from-indigo-700
                          hover:to-purple-500
                        "
                        style={{
                          height: `${Math.max(
                            height,
                            count > 0 ? 8 : 2
                          )}%`,
                        }}
                      >

                        <div
                          className="
                            pointer-events-none absolute
                            -top-10 left-1/2
                            hidden -translate-x-1/2
                            rounded-lg bg-gray-900
                            px-3 py-1.5 text-xs
                            text-white shadow-lg
                            group-hover:block
                          "
                        >
                          {count} orders
                        </div>

                      </div>

                      <span className="mt-3 whitespace-nowrap text-[10px] text-gray-400">
                        {label}
                      </span>

                    </div>
                  );
                })}

              </div>
            )}

          </div>

        </div>

        {/* STATUS */}
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">

          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Order Status
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Current order distribution
            </p>
          </div>

          <div className="mt-6 space-y-3">

            {Object.entries(STATUS_CONFIG).map(
              ([status, config]) => {

                const count =
                  statusMap[status] || 0;

                return (
                  <div
                    key={status}
                    className={`
                      flex items-center justify-between
                      rounded-xl border p-3
                      transition-all duration-200
                      hover:-translate-y-0.5
                      ${config.bg}
                      ${config.border}
                    `}
                  >

                    <div className="flex items-center gap-3">

                      <span className="text-lg">
                        {config.icon}
                      </span>

                      <span
                        className={`text-sm font-semibold ${config.text}`}
                      >
                        {config.label}
                      </span>

                    </div>

                    <span
                      className={`text-lg font-bold ${config.text}`}
                    >
                      {count}
                    </span>

                  </div>
                );
              }
            )}

          </div>

        </div>

      </div>

      {/* DAILY REVENUE */}
      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">

        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">

          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Daily Collected Revenue
            </h2>

            <p className="text-sm text-gray-500">
              Payments received during the selected period
            </p>
          </div>

          <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">
            Total: {formatCurrency(
              totals.total_revenue
            )}
          </div>

        </div>

        <div className="mt-6 space-y-4">

          {byDay.length === 0 ? (
            <p className="py-8 text-center text-gray-400">
              No revenue data available.
            </p>
          ) : (
            byDay.map((day) => {

              const revenue =
                Number(day.revenue || 0);

              const totalRevenue =
                Number(
                  totals.total_revenue || 0
                );

              const percentage =
                totalRevenue > 0
                  ? (revenue / totalRevenue) * 100
                  : 0;

              const date = new Date(
                day.day
              );

              const label =
                date.toLocaleDateString(
                  'en-IN',
                  {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  }
                );

              return (
                <div key={day.day}>

                  <div className="mb-2 flex items-center justify-between">

                    <span className="text-sm font-medium text-gray-600">
                      {label}
                    </span>

                    <span className="text-sm font-bold text-gray-900">
                      {formatCurrency(revenue)}
                    </span>

                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">

                    <div
                      className="
                        h-full rounded-full
                        bg-gradient-to-r
                        from-emerald-500
                        to-teal-500
                        transition-all duration-700
                      "
                      style={{
                        width: `${Math.min(
                          percentage,
                          100
                        )}%`,
                      }}
                    />

                  </div>

                </div>
              );
            })
          )}

        </div>

      </div>

    </div>
  );
}