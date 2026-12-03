import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'data', 'db.json');
const ADMIN_PASSKEY = process.env.ADMIN_KEY || 'admin123';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function readDB() {
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw);
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

// Health & System Telemetry
app.get('/api/health', (req, res) => {
  const db = readDB();
  res.json({
    status: 'ONLINE',
    service: 'NexoraCommerce Full-Stack API',
    productsCount: db.products.length,
    ordersCount: db.orders.length,
    timestamp: new Date().toISOString()
  });
});

// Get all products (supports ?category= and ?search=)
app.get('/api/products', (req, res) => {
  const db = readDB();
  let list = db.products;
  const { category, search } = req.query;

  if (category && category !== 'All') {
    list = list.filter(p => p.category.toLowerCase() === category.toLowerCase());
  }
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  }
  res.json(list);
});

// Admin: Add new product
app.post('/api/products', (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey !== ADMIN_PASSKEY) {
    return res.status(401).json({ error: 'Invalid Admin Passkey' });
  }

  const { name, category, price, stock, badge, description } = req.body;
  if (!name || !price) {
    return res.status(400).json({ error: 'Product name and price are required' });
  }

  const db = readDB();
  const newProduct = {
    id: Date.now(),
    name: String(name).trim(),
    category: String(category || 'General').trim(),
    price: Number(price),
    stock: Number(stock || 10),
    badge: String(badge || 'New').trim(),
    description: String(description || 'High-performance tech product.').trim()
  };

  db.products.unshift(newProduct);
  writeDB(db);
  res.status(201).json(newProduct);
});

// Admin: Delete product
app.delete('/api/products/:id', (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey !== ADMIN_PASSKEY) {
    return res.status(401).json({ error: 'Invalid Admin Passkey' });
  }

  const db = readDB();
  const id = Number(req.params.id);
  db.products = db.products.filter(p => p.id !== id);
  writeDB(db);
  res.json({ deleted: true });
});

// Place Customer Order (validates stock & deducts inventory)
app.post('/api/orders', (req, res) => {
  const { customerName, customerEmail, shippingAddress, items } = req.body;
  if (!customerName || !shippingAddress || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Customer details and at least one cart item are required.' });
  }

  const db = readDB();
  let total = 0;
  const verifiedItems = [];

  for (const cartItem of items) {
    const product = db.products.find(p => p.id === Number(cartItem.id));
    if (!product) {
      return res.status(404).json({ error: `Product not found: ${cartItem.name}` });
    }
    const qty = Math.max(1, Number(cartItem.qty || 1));
    if (product.stock < qty) {
      return res.status(400).json({ error: `Insufficient stock for ${product.name}` });
    }
    product.stock -= qty;
    total += product.price * qty;
    verifiedItems.push({
      id: product.id,
      name: product.name,
      price: product.price,
      qty
    });
  }

  const order = {
    orderId: 'ORD-' + Math.floor(1000 + Math.random() * 9000),
    customerName: String(customerName).trim(),
    customerEmail: String(customerEmail || '').trim(),
    shippingAddress: String(shippingAddress).trim(),
    items: verifiedItems,
    total,
    status: 'Confirmed',
    createdAt: new Date().toISOString()
  };

  db.orders.unshift(order);
  writeDB(db);
  res.status(201).json(order);
});

// Get all orders
app.get('/api/orders', (req, res) => {
  const db = readDB();
  res.json(db.orders);
});

// Admin: Update order status
app.patch('/api/orders/:orderId', (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey !== ADMIN_PASSKEY) {
    return res.status(401).json({ error: 'Invalid Admin Passkey' });
  }

  const db = readDB();
  const order = db.orders.find(o => o.orderId === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  order.status = req.body.status || 'Shipped';
  writeDB(db);
  res.json(order);
});

// Fallback to SPA index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`NexoraCommerce Full-Stack Server running on http://localhost:${PORT}`);
});
