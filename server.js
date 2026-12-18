const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const PORT = 3000;
const ROOT = __dirname;
const DB_FILE = path.join(ROOT, "shoplane.db");
const db = new DatabaseSync(DB_FILE);
const UPLOAD_DIR = path.join(ROOT, "img", "uploads");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user', 'seller'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    price INTEGER NOT NULL,
    is_accessory INTEGER NOT NULL,
    description TEXT NOT NULL,
    preview TEXT NOT NULL,
    photos TEXT NOT NULL,
    seller_id TEXT,
    seller_name TEXT,
    FOREIGN KEY(seller_id) REFERENCES users(id) ON DELETE SET NULL
  );
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    total INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(customer_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS order_items (
    order_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    seller_id TEXT,
    FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
  );
`);

const orderItemColumns = db.prepare("PRAGMA table_info(order_items)").all();
if (!orderItemColumns.some(column => column.name === "status")) {
  db.exec("ALTER TABLE order_items ADD COLUMN status TEXT NOT NULL DEFAULT 'Placed'");
}

function hashPassword(password) {
  return crypto.createHash("sha256").update(password).digest("hex");
}

function insertUser(id, name, email, password, role) {
  db.prepare(`
    INSERT OR IGNORE INTO users(id, name, email, password_hash, role)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, name, email, hashPassword(password), role);
}

insertUser("user-demo", "Demo User", "user@shoplane.com", "user123", "user");
insertUser("seller-demo", "Demo Seller", "seller@shoplane.com", "seller123", "seller");

if (db.prepare("SELECT COUNT(*) AS count FROM products").get().count === 0) {
  const baseProducts = JSON.parse(fs.readFileSync(path.join(ROOT, "products.json"), "utf8"));
  const insert = db.prepare(`
    INSERT INTO products(id, name, brand, price, is_accessory, description, preview, photos)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const product of baseProducts) {
    insert.run(
      String(product.id),
      product.name,
      product.brand,
      product.price,
      product.isAccessory ? 1 : 0,
      product.description,
      product.preview,
      JSON.stringify(product.photos)
    );
  }
}

const baseProducts = JSON.parse(fs.readFileSync(path.join(ROOT, "products.json"), "utf8"));
const syncBaseImages = db.prepare(`
  UPDATE products SET preview = ?, photos = ? WHERE id = ?
`);
for (const product of baseProducts) {
  syncBaseImages.run(
    product.preview,
    JSON.stringify(product.photos),
    String(product.id)
  );
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(value));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", chunk => {
      body += chunk;
      if (body.length > 4_000_000) request.destroy();
    });
    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

function getUserFromRequest(request) {
  const authorization = request.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return null;
  const now = Date.now();
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  const session = db.prepare(`
    SELECT u.id, u.name, u.email, u.role
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at >= ?
  `).get(token, now);
  return session || null;
}

function createSession(user) {
  const token = crypto.randomBytes(32).toString("hex");
  db.prepare(`
    INSERT INTO sessions(token, user_id, expires_at)
    VALUES (?, ?, ?)
  `).run(token, user.id, Date.now() + 24 * 60 * 60 * 1000);
  return token;
}

function productRows() {
  return db.prepare("SELECT * FROM products ORDER BY rowid").all().map(row => ({
    id: row.id,
    name: row.name,
    brand: row.brand,
    price: row.price,
    isAccessory: Boolean(row.is_accessory),
    description: row.description,
    preview: row.preview,
    photos: JSON.parse(row.photos),
    sellerId: row.seller_id,
    sellerName: row.seller_name
  }));
}

async function handleApi(request, response, url) {
  if (request.method === "POST" && url.pathname === "/api/auth/signup") {
    const body = await readJson(request);
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const role = body.role === "seller" ? "seller" : "user";
    if (!name || !email || password.length < 4) {
      return sendJson(response, 400, { error: "Name, email, and a 4-character password are required." });
    }
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
      return sendJson(response, 409, { error: "An account already exists with this email." });
    }
    const id = "account-" + crypto.randomBytes(8).toString("hex");
    db.prepare(`
      INSERT INTO users(id, name, email, password_hash, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, name, email, hashPassword(password), role);
    const user = { id, name, email, role };
    return sendJson(response, 201, { token: createSession(user), user });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/login") {
    const body = await readJson(request);
    const email = String(body.email || "").trim().toLowerCase();
    const passwordHash = hashPassword(String(body.password || ""));
    const role = String(body.role || "");
    const user = db.prepare(`
      SELECT id, name, email, role FROM users
      WHERE email = ? AND password_hash = ? AND role = ?
    `).get(email, passwordHash, role);
    if (!user) return sendJson(response, 401, { error: "Email, password, or account type is incorrect." });
    return sendJson(response, 200, { token: createSession(user), user });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/logout") {
    const authorization = request.headers.authorization || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return sendJson(response, 200, { ok: true });
  }

  if (request.method === "GET" && url.pathname === "/api/profile") {
    const user = getUserFromRequest(request);
    if (!user) return sendJson(response, 401, { error: "Login required." });
    return sendJson(response, 200, user);
  }

  if (request.method === "PATCH" && url.pathname === "/api/profile") {
    const user = getUserFromRequest(request);
    if (!user) return sendJson(response, 401, { error: "Login required." });
    const body = await readJson(request);
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!name || !email) {
      return sendJson(response, 400, { error: "Name and email are required." });
    }
    const emailOwner = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (emailOwner && emailOwner.id !== user.id) {
      return sendJson(response, 409, { error: "This email is already in use." });
    }
    if (password && password.length < 4) {
      return sendJson(response, 400, { error: "Password must contain at least 4 characters." });
    }
    if (password) {
      db.prepare("UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?")
        .run(name, email, hashPassword(password), user.id);
    } else {
      db.prepare("UPDATE users SET name = ?, email = ? WHERE id = ?")
        .run(name, email, user.id);
    }
    const updated = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(user.id);
    return sendJson(response, 200, updated);
  }

  if (request.method === "GET" && url.pathname === "/api/user/orders") {
    const user = getUserFromRequest(request);
    if (!user || user.role !== "user") return sendJson(response, 403, { error: "User login required." });
    const orders = db.prepare(`
      SELECT id, customer_name, total, created_at
      FROM orders
      WHERE customer_id = ?
      ORDER BY created_at DESC
    `).all(user.id);
    const result = orders.map(order => ({
      ...order,
      items: db.prepare(`
        SELECT name, quantity, status
        FROM order_items
        WHERE order_id = ?
      `).all(order.id)
    }));
    return sendJson(response, 200, result);
  }

  if (request.method === "GET" && url.pathname === "/api/products") {
    return sendJson(response, 200, productRows());
  }

  if (request.method === "GET" && url.pathname.startsWith("/api/products/")) {
    const id = decodeURIComponent(url.pathname.slice("/api/products/".length));
    const product = productRows().find(function(entry) {
      return String(entry.id) === id;
    });
    if (!product) return sendJson(response, 404, { error: "Product not found." });
    return sendJson(response, 200, product);
  }

  if (request.method === "POST" && url.pathname === "/api/products") {
    const user = getUserFromRequest(request);
    if (!user || user.role !== "seller") return sendJson(response, 403, { error: "Seller login required." });
    const body = await readJson(request);
    const name = String(body.name || "").trim();
    const brand = String(body.brand || "").trim();
    const price = Number(body.price);
    if (!name || !brand || !Number.isFinite(price) || price <= 0) {
      return sendJson(response, 400, { error: "Valid product name, brand, and price are required." });
    }
    const id = "seller-" + crypto.randomBytes(8).toString("hex");
    let preview = String(body.preview || "").trim();
    if (preview.startsWith("data:image/")) {
      const match = preview.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/);
      if (!match) return sendJson(response, 400, { error: "Only PNG, JPEG, WebP, or GIF images are supported." });
      const imageBuffer = Buffer.from(match[2], "base64");
      if (imageBuffer.length > 2_000_000) {
        return sendJson(response, 400, { error: "Image must be smaller than 2 MB." });
      }
      const extension = match[1] === "image/jpeg" ? "jpg" :
        match[1].split("/")[1];
      const fileName = crypto.randomBytes(12).toString("hex") + "." + extension;
      fs.writeFileSync(path.join(UPLOAD_DIR, fileName), imageBuffer);
      preview = "/img/uploads/" + fileName;
    }
    preview = preview ||
      "https://placehold.co/600x800/e8edf5/24324a/png?text=" + encodeURIComponent(name);
    db.prepare(`
      INSERT INTO products(id, name, brand, price, is_accessory, description, preview, photos, seller_id, seller_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, brand, Math.round(price), body.isAccessory ? 1 : 0,
      String(body.description || "").trim(), preview, JSON.stringify([preview]),
      user.id, user.name);
    return sendJson(response, 201, productRows().find(product => product.id === id));
  }

  if (request.method === "DELETE" && url.pathname.startsWith("/api/products/")) {
    const user = getUserFromRequest(request);
    if (!user || user.role !== "seller") return sendJson(response, 403, { error: "Seller login required." });
    const id = decodeURIComponent(url.pathname.slice("/api/products/".length));
    const product = db.prepare("SELECT seller_id FROM products WHERE id = ?").get(id);
    if (!product) return sendJson(response, 404, { error: "Product not found." });
    if (product.seller_id !== user.id) return sendJson(response, 403, { error: "You cannot delete this product." });
    db.prepare("DELETE FROM products WHERE id = ?").run(id);
    return sendJson(response, 200, { ok: true });
  }

  if (request.method === "PUT" && url.pathname.startsWith("/api/products/")) {
    const user = getUserFromRequest(request);
    if (!user || user.role !== "seller") return sendJson(response, 403, { error: "Seller login required." });
    const id = decodeURIComponent(url.pathname.slice("/api/products/".length));
    const product = db.prepare("SELECT seller_id FROM products WHERE id = ?").get(id);
    if (!product) return sendJson(response, 404, { error: "Product not found." });
    if (product.seller_id !== user.id) return sendJson(response, 403, { error: "You cannot edit this product." });
    const body = await readJson(request);
    const name = String(body.name || "").trim();
    const brand = String(body.brand || "").trim();
    const price = Number(body.price);
    if (!name || !brand || !Number.isFinite(price) || price <= 0) {
      return sendJson(response, 400, { error: "Valid product name, brand, and price are required." });
    }
    db.prepare(`
      UPDATE products
      SET name = ?, brand = ?, price = ?, is_accessory = ?, description = ?, preview = ?, photos = ?
      WHERE id = ?
    `).run(name, brand, Math.round(price), body.isAccessory ? 1 : 0,
      String(body.description || "").trim(), String(body.preview || "").trim(),
      JSON.stringify([String(body.preview || "").trim()]), id);
    return sendJson(response, 200, productRows().find(entry => entry.id === id));
  }

  if (request.method === "POST" && url.pathname === "/api/orders") {
    const user = getUserFromRequest(request);
    if (!user || user.role !== "user") return sendJson(response, 403, { error: "User login required." });
    const body = await readJson(request);
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) return sendJson(response, 400, { error: "Cart is empty." });
    const orderId = "ORD-" + Date.now();
    let total = 0;
    const insertItem = db.prepare(`
      INSERT INTO order_items(order_id, product_id, name, quantity, seller_id)
      VALUES (?, ?, ?, ?, ?)
    `);
    db.exec("BEGIN");
    db.prepare(`
      INSERT INTO orders(id, customer_id, customer_name, total, created_at)
      VALUES (?, ?, ?, 0, ?)
    `).run(orderId, user.id, user.name, new Date().toISOString());
    for (const item of items) {
      const product = db.prepare("SELECT * FROM products WHERE id = ?").get(String(item.id));
      if (!product) {
        db.exec("ROLLBACK");
        return sendJson(response, 400, { error: "A cart product no longer exists." });
      }
      const quantity = Math.max(1, Number(item.quantity) || 1);
      total += product.price * quantity;
      insertItem.run(orderId, product.id, product.name, quantity, product.seller_id);
    }
    db.prepare(`
      UPDATE orders SET total = ? WHERE id = ?
    `).run(total, orderId);
    db.exec("COMMIT");
    return sendJson(response, 201, { id: orderId, total });
  }

  if (request.method === "GET" && url.pathname === "/api/seller/orders") {
    const user = getUserFromRequest(request);
    if (!user || user.role !== "seller") return sendJson(response, 403, { error: "Seller login required." });
    const orders = db.prepare(`
      SELECT o.id, o.customer_name, o.total, o.created_at
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      WHERE oi.seller_id = ?
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `).all(user.id);
    const result = orders.map(order => ({
      ...order,
      items: db.prepare(`
        SELECT name, quantity, status FROM order_items
        WHERE order_id = ? AND seller_id = ?
      `).all(order.id, user.id)
    }));
    return sendJson(response, 200, result);
  }

  if (request.method === "PATCH" && url.pathname.startsWith("/api/seller/orders/")) {
    const user = getUserFromRequest(request);
    if (!user || user.role !== "seller") return sendJson(response, 403, { error: "Seller login required." });
    const parts = url.pathname.split("/");
    const orderId = decodeURIComponent(parts[4] || "");
    const body = await readJson(request);
    const status = String(body.status || "");
    const allowed = ["Placed", "Packed", "Shipped", "Delivered", "Cancelled"];
    if (!allowed.includes(status)) {
      return sendJson(response, 400, { error: "Invalid order status." });
    }
    const ownedItem = db.prepare(`
      SELECT 1 FROM order_items
      WHERE order_id = ? AND seller_id = ?
    `).get(orderId, user.id);
    if (!ownedItem) return sendJson(response, 404, { error: "Order not found for this seller." });
    db.prepare(`
      UPDATE order_items SET status = ?
      WHERE order_id = ? AND seller_id = ?
    `).run(status, orderId, user.id);
    return sendJson(response, 200, { ok: true, status });
  }

  return sendJson(response, 404, { error: "API endpoint not found." });
}

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost:" + PORT);
  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }
    let requestedPath = decodeURIComponent(url.pathname);
    if (requestedPath === "/") requestedPath = "/index.html";
    let filePath = path.resolve(ROOT, "." + requestedPath);
    if (!path.extname(filePath) && fs.existsSync(filePath + ".html")) {
      filePath += ".html";
    }
    if (!filePath.startsWith(ROOT + path.sep)) {
      response.writeHead(403);
      return response.end("Forbidden");
    }
    fs.readFile(filePath, (error, content) => {
      if (error) {
        response.writeHead(error.code === "ENOENT" ? 404 : 500);
        response.end(error.code === "ENOENT" ? "Not found" : "Server error");
        return;
      }
      response.writeHead(200, {
        "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream"
      });
      response.end(content);
    });
  } catch (error) {
    console.error(error);
    sendJson(response, 500, { error: "Internal server error." });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("Shishupal Meena Marketplace running at http://localhost:" + PORT);
  console.log("Local SQLite database: " + DB_FILE);
});
