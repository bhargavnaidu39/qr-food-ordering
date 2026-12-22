const db = require('../config/db');
const ExcelJS = require('exceljs');

async function downloadRestaurantReport(req, res) {
  const requestedRestaurantId =
    Number(req.params.restaurantId);

  const restaurantId =
    Number(req.staff.restaurantId);

  // Prevent an admin from accessing
  // another restaurant's report
  if (
    !Number.isInteger(requestedRestaurantId) ||
    requestedRestaurantId !== restaurantId
  ) {
    return res.status(403).json({
      error: 'Access denied',
    });
  }

  const days = Number(req.query.days || 7);

  // Allow the same periods used by the Analytics page
  if (![1, 7, 30].includes(days)) {
    return res.status(400).json({
      error: 'Days must be 1, 7, or 30',
    });
  }

  try {
    // ==================================================
    // 1. RESTAURANT
    // ==================================================

    const restaurantResult = await db.query(
      `
      SELECT id, name
      FROM restaurants
      WHERE id = $1
      `,
      [restaurantId]
    );

    if (restaurantResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Restaurant not found',
      });
    }

    const restaurant = restaurantResult.rows[0];

    // ==================================================
    // 2. SUMMARY
    // ==================================================

    const summaryResult = await db.query(
      `
      SELECT
        COUNT(*) FILTER (
          WHERE status <> 'cancelled'
        ) AS total_orders,

        COUNT(*) FILTER (
          WHERE payment_status = 'paid'
            AND status <> 'cancelled'
        ) AS paid_orders,

        COALESCE(
          SUM(total_amount) FILTER (
            WHERE payment_status = 'paid'
              AND status <> 'cancelled'
          ),
          0
        ) AS total_revenue,

        COALESCE(
          AVG(
            EXTRACT(
              EPOCH FROM (accepted_at - created_at)
            )
          ) FILTER (WHERE accepted_at IS NOT NULL AND status <> 'cancelled'),
          0
        ) AS avg_accept_seconds,

        COALESCE(
          AVG(
            EXTRACT(
              EPOCH FROM (ready_at - created_at)
            )
          ) FILTER (WHERE ready_at IS NOT NULL AND status <> 'cancelled'),
          0
        ) AS avg_prep_seconds

      FROM orders

      WHERE restaurant_id = $1
        AND created_at >= NOW() - ($2 || ' days')::interval
      `,
      [restaurantId, days]
    );

    const summary = summaryResult.rows[0];

    // ==================================================
    // 3. ORDERS BY STATUS
    // ==================================================

    const statusResult = await db.query(
      `
      SELECT
        status,
        COUNT(*) AS count

      FROM orders

      WHERE restaurant_id = $1
        AND created_at >= NOW() - ($2 || ' days')::interval

      GROUP BY status

      ORDER BY status
      `,
      [restaurantId, days]
    );

    // ==================================================
    // 4. DAILY BREAKDOWN
    // ==================================================

    const dailyResult = await db.query(
      `
      SELECT
        DATE(created_at) AS day,
        COUNT(*) FILTER (WHERE status <> 'cancelled') AS count,

        COALESCE(
          SUM(total_amount) FILTER (
            WHERE payment_status = 'paid'
              AND status <> 'cancelled'
          ),
          0
        ) AS revenue

      FROM orders

      WHERE restaurant_id = $1
        AND created_at >= NOW() - ($2 || ' days')::interval

      GROUP BY DATE(created_at)

      ORDER BY day
      `,
      [restaurantId, days]
    );

    // ==================================================
    // 5. ORDER DETAILS
    // ==================================================

    const ordersResult = await db.query(
      `
      SELECT
        o.id,
        t.table_number,
        o.status,
        o.payment_status,
        o.payment_method,
        o.total_amount,
        o.created_at,
        o.accepted_at,
        o.ready_at,
        o.served_at

      FROM orders o

      LEFT JOIN tables t
        ON t.id = o.table_id

      WHERE o.restaurant_id = $1
        AND o.created_at >= NOW() - ($2 || ' days')::interval

      ORDER BY o.created_at DESC
      `,
      [restaurantId, days]
    );

    // ==================================================
    // 6. ITEM SALES
    // ==================================================

    const itemsResult = await db.query(
      `
      SELECT
        mi.name AS item_name,

        SUM(oi.quantity) AS quantity_sold,

        COALESCE(
          SUM(
            oi.quantity * oi.unit_price
          ),
          0
        ) AS revenue

      FROM order_items oi

      JOIN orders o
        ON o.id = oi.order_id

      JOIN menu_items mi
        ON mi.id = oi.menu_item_id

      WHERE o.restaurant_id = $1
        AND o.status <> 'cancelled'
        AND o.payment_status = 'paid'
        AND o.created_at >= NOW() - ($2 || ' days')::interval

      GROUP BY
        mi.id,
        mi.name

      ORDER BY
        quantity_sold DESC,
        revenue DESC
      `,
      [restaurantId, days]
    );

    // ==================================================
    // 7. TABLE PERFORMANCE
    // ==================================================

    const tableResult = await db.query(
      `
      SELECT
        COALESCE(
          t.table_number::text,
          'Unknown'
        ) AS table_number,

        COUNT(*) AS order_count,

        COALESCE(
          SUM(o.total_amount) FILTER (
            WHERE o.payment_status = 'paid'
              AND o.status <> 'cancelled'
          ),
          0
        ) AS revenue,

        COALESCE(
          AVG(o.total_amount) FILTER (
            WHERE o.payment_status = 'paid'
              AND o.status <> 'cancelled'
          ),
          0
        ) AS avg_order_value

      FROM orders o

      LEFT JOIN tables t
        ON t.id = o.table_id

      WHERE o.restaurant_id = $1
        AND o.status <> 'cancelled'
        AND o.created_at >= NOW() - ($2 || ' days')::interval

      GROUP BY
        t.id,
        t.table_number

      ORDER BY
        order_count DESC,
        revenue DESC
      `,
      [restaurantId, days]
    );

    // ==================================================
    // 8. CREATE EXCEL WORKBOOK
    // ==================================================

    const workbook = new ExcelJS.Workbook();

    workbook.creator = 'QR Food Ordering System';
    workbook.created = new Date();

    // ==================================================
    // 9. REPORT INFO SHEET
    // ==================================================

    const infoSheet = workbook.addWorksheet(
      'Report Info'
    );

    infoSheet.columns = [
      {
        header: 'Field',
        key: 'field',
        width: 30,
      },
      {
        header: 'Value',
        key: 'value',
        width: 40,
      },
    ];

    infoSheet.addRows([
      {
        field: 'Restaurant',
        value: restaurant.name,
      },
      {
        field: 'Restaurant ID',
        value: restaurant.id,
      },
      {
        field: 'Report Period',
        value: `Last ${days} days`,
      },
      {
        field: 'Generated At',
        value: new Date(),
      },
    ]);

    infoSheet.getRow(1).font = {
      bold: true,
    };

    // ==================================================
    // 10. SUMMARY SHEET
    // ==================================================

    const summarySheet = workbook.addWorksheet(
      'Summary'
    );

    summarySheet.columns = [
      {
        header: 'Metric',
        key: 'metric',
        width: 40,
      },
      {
        header: 'Value',
        key: 'value',
        width: 30,
      },
    ];

    const totalOrders =
      Number(summary.total_orders);

    const totalRevenue =
      Number(summary.total_revenue);

    const topTable =
      tableResult.rows[0] || null;

    const topItem =
      itemsResult.rows[0] || null;

    summarySheet.addRows([
      {
        metric: 'Total Orders',
        value: totalOrders,
      },
      {
        metric: 'Paid Orders',
        value: Number(summary.paid_orders || 0),
      },
      {
        metric: 'Collected Revenue',
        value: totalRevenue,
      },
      {
        metric: 'Average Paid Order Value',
        value:
          Number(summary.paid_orders || 0) > 0
            ? totalRevenue / Number(summary.paid_orders)
            : 0,
      },
      {
        metric: 'Most Active Table',
        value: topTable
          ? `Table ${topTable.table_number}`
          : 'No orders',
      },
      {
        metric: 'Orders from Most Active Table',
        value: topTable
          ? Number(topTable.order_count)
          : 0,
      },
      {
        metric: 'Revenue from Most Active Table',
        value: topTable
          ? Number(topTable.revenue)
          : 0,
      },
      {
        metric: 'Most Ordered Item',
        value: topItem
          ? topItem.item_name
          : 'No item sales',
      },
      {
        metric: 'Quantity of Most Ordered Item',
        value: topItem
          ? Number(topItem.quantity_sold)
          : 0,
      },
      {
        metric: 'Revenue from Most Ordered Item',
        value: topItem
          ? Number(topItem.revenue)
          : 0,
      },
      {
        metric: 'Average Accept Time (seconds)',
        value:
          Number(summary.avg_accept_seconds),
      },
      {
        metric: 'Average Preparation Time (seconds)',
        value:
          Number(summary.avg_prep_seconds),
      },
    ]);

    summarySheet.getRow(1).font = {
      bold: true,
    };

    // ==================================================
    // 11. STATUS BREAKDOWN SHEET
    // ==================================================

    const statusSheet = workbook.addWorksheet(
      'Status Breakdown'
    );

    statusSheet.columns = [
      {
        header: 'Status',
        key: 'status',
        width: 20,
      },
      {
        header: 'Orders',
        key: 'count',
        width: 15,
      },
    ];

    statusSheet.addRows(
      statusResult.rows.map((row) => ({
        status: row.status,
        count: Number(row.count),
      }))
    );

    statusSheet.getRow(1).font = {
      bold: true,
    };

    // ==================================================
    // 12. DAILY BREAKDOWN SHEET
    // ==================================================

    const dailySheet = workbook.addWorksheet(
      'Daily Breakdown'
    );

    dailySheet.columns = [
      {
        header: 'Date',
        key: 'day',
        width: 15,
      },
      {
        header: 'Orders',
        key: 'count',
        width: 15,
      },
      {
        header: 'Revenue',
        key: 'revenue',
        width: 20,
      },
    ];

    dailySheet.addRows(
      dailyResult.rows.map((row) => ({
        day: row.day,
        count: Number(row.count),
        revenue: Number(row.revenue),
      }))
    );

    dailySheet.getRow(1).font = {
      bold: true,
    };

    dailySheet.getColumn('day').numFmt =
      'dd-mm-yyyy';

    dailySheet.getColumn('revenue').numFmt =
      '#,##0.00';

    // ==================================================
    // 13. ORDER DETAILS SHEET
    // ==================================================

    const orderSheet = workbook.addWorksheet(
      'Order Details'
    );

    orderSheet.columns = [
      {
        header: 'Order ID',
        key: 'id',
        width: 12,
      },
      {
        header: 'Table',
        key: 'table_number',
        width: 12,
      },
      {
        header: 'Status',
        key: 'status',
        width: 15,
      },
      {
        header: 'Payment Status',
        key: 'payment_status',
        width: 18,
      },
      {
        header: 'Payment Method',
        key: 'payment_method',
        width: 18,
      },
      {
        header: 'Total Amount',
        key: 'total_amount',
        width: 18,
      },
      {
        header: 'Created At',
        key: 'created_at',
        width: 22,
      },
      {
        header: 'Accepted At',
        key: 'accepted_at',
        width: 22,
      },
      {
        header: 'Ready At',
        key: 'ready_at',
        width: 22,
      },
      {
        header: 'Served At',
        key: 'served_at',
        width: 22,
      },
    ];

    orderSheet.addRows(
      ordersResult.rows.map((order) => ({
        id: order.id,
        table_number: order.table_number,
        status: order.status,
        payment_status: order.payment_status,
        payment_method: order.payment_method,
        total_amount: Number(order.total_amount),
        created_at: order.created_at,
        accepted_at: order.accepted_at,
        ready_at: order.ready_at,
        served_at: order.served_at,
      }))
    );

    orderSheet.getRow(1).font = {
      bold: true,
    };

    orderSheet.getColumn(
      'total_amount'
    ).numFmt = '#,##0.00';

    orderSheet.getColumn(
      'created_at'
    ).numFmt = 'dd-mm-yyyy hh:mm';

    orderSheet.getColumn(
      'accepted_at'
    ).numFmt = 'dd-mm-yyyy hh:mm';

    orderSheet.getColumn(
      'ready_at'
    ).numFmt = 'dd-mm-yyyy hh:mm';

    orderSheet.getColumn(
      'served_at'
    ).numFmt = 'dd-mm-yyyy hh:mm';

    // ==================================================
    // 14. TABLE PERFORMANCE SHEET
    // ==================================================

    const tableSheet = workbook.addWorksheet(
      'Table Performance'
    );

    tableSheet.columns = [
      {
        header: 'Table',
        key: 'table_number',
        width: 18,
      },
      {
        header: 'Orders',
        key: 'order_count',
        width: 15,
      },
      {
        header: 'Revenue',
        key: 'revenue',
        width: 20,
      },
      {
        header: 'Average Order Value',
        key: 'avg_order_value',
        width: 22,
      },
    ];

    tableSheet.addRows(
      tableResult.rows.map((table) => ({
        table_number:
          `Table ${table.table_number}`,

        order_count:
          Number(table.order_count),

        revenue:
          Number(table.revenue),

        avg_order_value:
          Number(table.avg_order_value),
      }))
    );

    tableSheet.getRow(1).font = {
      bold: true,
    };

    tableSheet.getColumn(
      'revenue'
    ).numFmt = '#,##0.00';

    tableSheet.getColumn(
      'avg_order_value'
    ).numFmt = '#,##0.00';

    // ==================================================
    // 15. ITEM SALES SHEET
    // ==================================================

    const itemSheet = workbook.addWorksheet(
      'Item Sales'
    );

    itemSheet.columns = [
      {
        header: 'Rank',
        key: 'rank',
        width: 10,
      },
      {
        header: 'Item',
        key: 'item_name',
        width: 35,
      },
      {
        header: 'Quantity Sold',
        key: 'quantity_sold',
        width: 20,
      },
      {
        header: 'Revenue',
        key: 'revenue',
        width: 20,
      },
    ];

    itemSheet.addRows(
      itemsResult.rows.map((item, index) => ({
        rank: index + 1,
        item_name: item.item_name,
        quantity_sold:
          Number(item.quantity_sold),
        revenue:
          Number(item.revenue),
      }))
    );

    itemSheet.getRow(1).font = {
      bold: true,
    };

    itemSheet.getColumn(
      'revenue'
    ).numFmt = '#,##0.00';

    // ==================================================
    // 16. BASIC TABLE STYLING
    // ==================================================

    const sheets = [
      infoSheet,
      summarySheet,
      statusSheet,
      dailySheet,
      orderSheet,
      tableSheet,
      itemSheet,
    ];

    for (const sheet of sheets) {
      sheet.getRow(1).font = {
        bold: true,
      };

      sheet.views = [
        {
          state: 'frozen',
          ySplit: 1,
        },
      ];

      // Add autofilter to the header row
      if (sheet.rowCount > 1) {
        sheet.autoFilter = {
          from: 'A1',
          to: `${sheet.getColumn(sheet.columnCount).letter}1`,
        };
      }
    }

    // ==================================================
    // 17. SEND EXCEL FILE
    // ==================================================

    const safeRestaurantName =
      restaurant.name
        .replace(/[^a-z0-9]/gi, '-')
        .toLowerCase();

    const fileName =
      `${safeRestaurantName}-restaurant-report-${days}days.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileName}"`
    );

    await workbook.xlsx.write(res);

    res.end();
  } catch (err) {
    console.error(
      'downloadRestaurantReport error:',
      err
    );

    if (!res.headersSent) {
      return res.status(500).json({
        error:
          'Failed to generate restaurant report',
      });
    }
  }
}

module.exports = {
  downloadRestaurantReport,
};
