import express from 'express';
import { getAllOrders, updateOrderStatus, getOrderStats } from '../services/orderService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Login page
router.get('/login', (req, res) => {
  if (req.session.isAdmin) {
    return res.redirect('/admin');
  }
  res.render('admin/login', { error: null });
});

// Login handler
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  // Hardcoded credentials (change in production)
  if (username === 'admin' && password === 'admin123') {
    req.session.isAdmin = true;
    return res.redirect('/admin');
  }

  res.render('admin/login', { error: 'Invalid credentials' });
});

// Logout
router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/admin/login');
});

// Dashboard (protected)
router.get('/', requireAuth, (req, res) => {
  const status = req.query.status || null;
  const orders = getAllOrders(status);
  const stats = getOrderStats();

  res.render('admin/dashboard', {
    orders,
    stats,
    currentFilter: status
  });
});

// Update order status (API)
router.post('/orders/:id/status', requireAuth, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ['pending', 'confirmed', 'preparing', 'delivered', 'cancelled'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  const updated = updateOrderStatus(id, status);

  if (updated) {
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'Order not found' });
  }
});

// Get orders (API for polling)
router.get('/api/orders', requireAuth, (req, res) => {
  const status = req.query.status || null;
  const orders = getAllOrders(status);
  res.json({ orders });
});

export default router;
