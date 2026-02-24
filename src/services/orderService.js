import dbModule from '../database/db.js';
import { saveDatabase } from '../database/db.js';

function getDb() {
  return dbModule.get();
}

export function createOrder(orderData) {
  const db = getDb();

  db.run(
    `INSERT INTO orders (session_id, customer_name, phone, order_type, address, items_json, order_total, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      orderData.sessionId,
      orderData.customerName || null,
      orderData.phone || null,
      orderData.orderType || 'delivery',
      orderData.address || null,
      JSON.stringify(orderData.items),
      orderData.total,
      'pending'
    ]
  );

  const result = db.exec('SELECT last_insert_rowid() as id');
  saveDatabase();

  return result[0].values[0][0];
}

export function getOrderById(id) {
  const db = getDb();
  const result = db.exec('SELECT * FROM orders WHERE id = ?', [id]);

  if (result.length === 0 || result[0].values.length === 0) {
    return null;
  }

  const order = rowToObject(result[0].columns, result[0].values[0]);
  order.items = JSON.parse(order.items_json);

  return order;
}

export function getAllOrders(status = null) {
  const db = getDb();
  let query = 'SELECT * FROM orders';
  let params = [];

  if (status) {
    query += ' WHERE status = ?';
    params.push(status);
  }

  query += ' ORDER BY created_at DESC';

  const result = db.exec(query, params);

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map(row => {
    const order = rowToObject(result[0].columns, row);
    order.items = JSON.parse(order.items_json);
    return order;
  });
}

export function updateOrderStatus(id, status) {
  const db = getDb();
  db.run('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
  saveDatabase();
  return true;
}

export function getOrderStats() {
  const db = getDb();
  const result = db.exec(`
    SELECT
      status,
      COUNT(*) as count,
      SUM(order_total) as total
    FROM orders
    GROUP BY status
  `);

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map(row =>
    rowToObject(result[0].columns, row)
  );
}

function rowToObject(columns, values) {
  const obj = {};
  columns.forEach((col, i) => {
    obj[col] = values[i];
  });
  return obj;
}
