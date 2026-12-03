# NexoraCommerce — Complete Full-Stack Web Application

A full-stack E-Commerce & Order Management web application built with **Node.js**, **Express**, **REST APIs**, **Persistent JSON Database**, and a **Responsive Vanilla JS/CSS Frontend**.

## Features
- **Live Storefront:** Category filtering, real-time search, and stock badges.
- **Shopping Cart & Checkout:** Persistent browser cart + server-side order verification & automatic stock deduction.
- **Order History:** Real-time order tracking (`GET /api/orders`).
- **Protected Admin Panel:** Passkey-authenticated (`admin123`) inventory creation, deletion, and order status updates.

## Run Locally
```bash
npm install
npm start
```
Then open `http://localhost:3000`.

## Deploy to Render (Single Web Service)
1. Push this folder to a GitHub repository.
2. Create a new **Web Service** on Render connected to that repo.
3. Set **Build Command:** `npm install`
4. Set **Start Command:** `npm start`
5. Deploy and copy your live `.onrender.com` URL!
