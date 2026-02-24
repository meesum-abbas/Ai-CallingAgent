import { initDatabase, saveDatabase } from './db.js';

async function setup() {
  const db = await initDatabase();

  // Create orders table
  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      customer_name TEXT,
      phone TEXT,
      order_type TEXT,
      address TEXT,
      items_json TEXT NOT NULL,
      order_total INTEGER NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create index on status for faster filtering
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)
  `);

  // Create index on created_at for sorting
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at)
  `);

  saveDatabase();

  console.log('✅ Database setup complete');
  console.log(`📁 Database will be saved to: data/restaurant.db`);

  process.exit(0);
}

setup().catch(err => {
  console.error('Setup failed:', err);
  process.exit(1);
});
