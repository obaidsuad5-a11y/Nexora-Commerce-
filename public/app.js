let currentCategory = 'All';
let productsCache = [];
let cart = JSON.parse(localStorage.getItem('nexora_cart') || '[]');

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 2600);
}

function switchView(view, btn) {
  document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('view-' + view).classList.add('active');
  if (btn) btn.classList.add('active');

  if (view === 'cart') renderCart();
  if (view === 'orders') loadOrders();
  if (view === 'admin') renderAdminProducts();
}

async function checkHealth() {
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    document.getElementById('apiStatus').textContent = `API: ${data.status} (${data.productsCount} items)`;
  } catch (e) {
    document.getElementById('apiStatus').textContent = 'API: Offline';
  }
}

function filterCategory(cat, btn) {
  currentCategory = cat;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  loadProducts();
}

async function loadProducts() {
  const search = document.getElementById('searchInput').value.trim();
  const params = new URLSearchParams();
  if (currentCategory !== 'All') params.set('category', currentCategory);
  if (search) params.set('search', search);

  const res = await fetch('/api/products?' + params.toString());
  productsCache = await res.json();

  const grid = document.getElementById('productGrid');
  if (productsCache.length === 0) {
    grid.innerHTML = '<p style="color:#94a3b8;">No matching products found.</p>';
    return;
  }

  grid.innerHTML = productsCache.map(p => `
    <div class="card">
      <div>
        <div class="card-top">
          <span class="badge">${p.badge} • ${p.category}</span>
          <span class="stock">${p.stock > 0 ? p.stock + ' in stock' : 'Out of stock'}</span>
        </div>
        <h3>${p.name}</h3>
        <p>${p.description}</p>
      </div>
      <div class="card-bottom">
        <span class="price">৳${Number(p.price).toLocaleString()}</span>
        <button class="btn-primary" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToCart(${p.id})">
          ${p.stock > 0 ? 'Add to Cart' : 'Sold Out'}
        </button>
      </div>
    </div>
  `).join('');

  renderAdminProducts();
}

function saveCart() {
  localStorage.setItem('nexora_cart', JSON.stringify(cart));
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  document.getElementById('cartCount').textContent = totalQty;
}

function addToCart(id) {
  const prod = productsCache.find(p => p.id === id);
  if (!prod) return;
  const existing = cart.find(c => c.id === id);
  if (existing) {
    if (existing.qty < prod.stock) existing.qty += 1;
  } else {
    cart.push({ id: prod.id, name: prod.name, price: prod.price, qty: 1 });
  }
  saveCart();
  showToast(`Added "${prod.name}" to cart`);
}

function removeFromCart(id) {
  cart = cart.filter(c => c.id !== id);
  saveCart();
  renderCart();
}

function renderCart() {
  const box = document.getElementById('cartItems');
  if (cart.length === 0) {
    box.innerHTML = '<p style="color:#94a3b8;margin-top:10px;">Your cart is empty.</p>';
    document.getElementById('cartTotal').textContent = '0';
    return;
  }

  let total = 0;
  box.innerHTML = cart.map(item => {
    total += item.price * item.qty;
    return `
      <div class="cart-row">
        <div>
          <strong>${item.name}</strong> × ${item.qty}
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <span>৳${(item.price * item.qty).toLocaleString()}</span>
          <button class="btn-danger" onclick="removeFromCart(${item.id})">Remove</button>
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('cartTotal').textContent = total.toLocaleString();
}

document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (cart.length === 0) {
    showToast('Add items to cart first!');
    return;
  }

  const payload = {
    customerName: document.getElementById('custName').value,
    customerEmail: document.getElementById('custEmail').value,
    shippingAddress: document.getElementById('custAddress').value,
    items: cart
  };

  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Order failed');
    return;
  }

  cart = [];
  saveCart();
  e.target.reset();
  await loadProducts();
  await checkHealth();
  showToast(`Order ${data.orderId} confirmed!`);
  switchView('orders');
});

async function loadOrders() {
  const res = await fetch('/api/orders');
  const orders = await res.json();
  const list = document.getElementById('ordersList');

  if (orders.length === 0) {
    list.innerHTML = '<p style="color:#94a3b8;">No orders yet.</p>';
    return;
  }

  list.innerHTML = orders.map(o => `
    <div class="order-row">
      <div>
        <strong>${o.orderId}</strong> — ${o.customerName} (${o.shippingAddress})
        <div style="font-size:0.85rem;color:#94a3b8;">
          Items: ${o.items.map(i => `${i.name} x${i.qty}`).join(', ')} • Total: ৳${Number(o.total).toLocaleString()}
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <span class="badge">${o.status}</span>
        ${o.status !== 'Delivered' ? `<button class="cat-btn" onclick="markShipped('${o.orderId}')">Mark Shipped</button>` : ''}
      </div>
    </div>
  `).join('');
}

async function markShipped(orderId) {
  const key = document.getElementById('adminKeyInput').value;
  const res = await fetch(`/api/orders/${orderId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-key': key
    },
    body: JSON.stringify({ status: 'Shipped' })
  });
  if (!res.ok) {
    showToast('Invalid Admin Passkey');
    return;
  }
  showToast(`Order ${orderId} marked Shipped`);
  loadOrders();
}

document.getElementById('addProductForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const key = document.getElementById('adminKeyInput').value;
  const payload = {
    name: document.getElementById('pName').value,
    category: document.getElementById('pCategory').value,
    price: Number(document.getElementById('pPrice').value),
    stock: Number(document.getElementById('pStock').value),
    badge: document.getElementById('pBadge').value,
    description: document.getElementById('pDesc').value
  };

  const res = await fetch('/api/products', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-key': key
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const err = await res.json();
    showToast(err.error || 'Failed to add product');
    return;
  }

  e.target.reset();
  await loadProducts();
  await checkHealth();
  showToast('New product saved to database!');
});

function renderAdminProducts() {
  const list = document.getElementById('adminProductList');
  if (!list) return;
  list.innerHTML = productsCache.map(p => `
    <div class="order-row">
      <div>
        <strong>${p.name}</strong> (${p.category}) — ৳${Number(p.price).toLocaleString()} | Stock: ${p.stock}
      </div>
      <button class="btn-danger" onclick="deleteProduct(${p.id})">Delete</button>
    </div>
  `).join('');
}

async function deleteProduct(id) {
  const key = document.getElementById('adminKeyInput').value;
  const res = await fetch(`/api/products/${id}`, {
    method: 'DELETE',
    headers: { 'x-admin-key': key }
  });
  if (!res.ok) {
    showToast('Invalid Admin Passkey');
    return;
  }
  await loadProducts();
  await checkHealth();
  showToast('Product removed from database');
}

saveCart();
checkHealth();
loadProducts();
