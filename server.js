require("dotenv").config();

const express = require("express");
const path = require("path");
const { closePool, query } = require("./TerraformTeamWork/database/db");
const {
  HttpError,
  archiveProduct,
  cancelOrder,
  createOrder,
  createProduct,
  listOrders,
  listProducts,
  updateProduct,
} = require("./TerraformTeamWork/database/store");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const MAX_ITEMS_PER_ORDER = 100;

app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "client")));

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function httpError(status, message) {
  return new HttpError(status, message);
}

function requiredText(value, fieldName, maxLength) {
  if (typeof value !== "string") {
    throw httpError(400, `${fieldName} is required.`);
  }

  const text = value.trim();
  if (!text) {
    throw httpError(400, `${fieldName} is required.`);
  }

  if (text.length > maxLength) {
    throw httpError(400, `${fieldName} is too long.`);
  }

  return text;
}

function optionalText(value, fieldName, maxLength) {
  if (typeof value !== "string") {
    throw httpError(400, `${fieldName} must be text.`);
  }

  const text = value.trim();
  if (text.length > maxLength) {
    throw httpError(400, `${fieldName} is too long.`);
  }

  return text;
}

function positivePrice(value) {
  const price = Number(value);
  if (!Number.isFinite(price) || price <= 0) {
    throw httpError(400, "Product price must be greater than zero.");
  }

  return price;
}

function stockCount(value) {
  const stock = Number(value);
  if (!Number.isSafeInteger(stock) || stock < 0) {
    throw httpError(400, "Product stock must be a whole number of zero or more.");
  }

  return stock;
}

function imagePath(value) {
  if (value === undefined || value === null || value === "") {
    return "";
  }

  if (typeof value !== "string") {
    throw httpError(400, "Product image must be text.");
  }

  const image = value.trim();
  if (!image.startsWith("/images/") || image.includes("..")) {
    throw httpError(400, "Product image must be a local /images/ path.");
  }

  return image;
}

function productInput(body, partial = false) {
  if (!isPlainObject(body)) {
    throw httpError(400, "Product payload must be an object.");
  }

  const allowedFields = new Set(["name", "description", "price", "stock", "image"]);
  const suppliedFields = Object.keys(body);

  if (suppliedFields.some((field) => !allowedFields.has(field))) {
    throw httpError(400, "Product payload contains an unsupported field.");
  }

  if (partial && suppliedFields.length === 0) {
    throw httpError(400, "At least one product field must be provided.");
  }

  if (!partial) {
    return {
      name: requiredText(body.name, "Product name", 150),
      description: body.description === undefined
        ? ""
        : optionalText(body.description, "Product description", 5_000),
      price: positivePrice(body.price),
      stock: stockCount(body.stock),
      image: imagePath(body.image),
    };
  }

  const updates = {};
  if (Object.hasOwn(body, "name")) {
    updates.name = requiredText(body.name, "Product name", 150);
  }
  if (Object.hasOwn(body, "description")) {
    updates.description = optionalText(body.description, "Product description", 5_000);
  }
  if (Object.hasOwn(body, "price")) {
    updates.price = positivePrice(body.price);
  }
  if (Object.hasOwn(body, "stock")) {
    updates.stock = stockCount(body.stock);
  }
  if (Object.hasOwn(body, "image")) {
    updates.image = imagePath(body.image);
  }

  return updates;
}

function positiveId(value, fieldName = "ID") {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw httpError(400, `Invalid ${fieldName.toLowerCase()}.`);
  }

  return id;
}

function orderInput(body) {
  if (!isPlainObject(body)) {
    throw httpError(400, "Order payload must be an object.");
  }

  const customerName = requiredText(body.customerName, "Customer name", 150);
  const customerEmail = requiredText(body.customerEmail, "Customer email", 254).toLowerCase();
  const customerAddress = requiredText(body.customerAddress, "Customer address", 1_000);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw httpError(400, "Customer email is invalid.");
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw httpError(400, "Order must contain at least one item.");
  }

  if (body.items.length > MAX_ITEMS_PER_ORDER) {
    throw httpError(400, "Order contains too many line items.");
  }

  const quantitiesByProductId = new Map();

  for (const item of body.items) {
    if (!isPlainObject(item)) {
      throw httpError(400, "Each order item must be an object.");
    }

    const id = positiveId(item.id, "product ID");
    const quantity = Number(item.quantity);

    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      throw httpError(400, "Item quantity must be a positive whole number.");
    }

    const combinedQuantity = (quantitiesByProductId.get(id) || 0) + quantity;
    if (!Number.isSafeInteger(combinedQuantity)) {
      throw httpError(400, "Item quantity is too large.");
    }

    quantitiesByProductId.set(id, combinedQuantity);
  }

  return {
    customerName,
    customerEmail,
    customerAddress,
    items: [...quantitiesByProductId].map(([id, quantity]) => ({ id, quantity })),
  };
}

app.get("/health", asyncRoute(async (req, res) => {
  await query("SELECT 1");
  res.json({ status: "ok" });
}));

app.get("/api/products", asyncRoute(async (req, res) => {
  res.json(await listProducts());
}));

app.post("/api/products", asyncRoute(async (req, res) => {
  const product = await createProduct(productInput(req.body));
  res.status(201).json({ message: "Product saved successfully.", product });
}));

app.put("/api/products/:id", asyncRoute(async (req, res) => {
  const product = await updateProduct(
    positiveId(req.params.id, "product ID"),
    productInput(req.body, true),
  );
  res.json({ message: "Product updated successfully.", product });
}));

app.delete("/api/products/:id", asyncRoute(async (req, res) => {
  await archiveProduct(positiveId(req.params.id, "product ID"));
  res.json({ message: "Product archived successfully." });
}));

app.get("/api/orders", asyncRoute(async (req, res) => {
  res.json(await listOrders());
}));

app.post("/api/orders", asyncRoute(async (req, res) => {
  const order = await createOrder(orderInput(req.body));
  res.status(201).json({ message: "Order saved successfully.", order });
}));

app.delete("/api/orders/:id", asyncRoute(async (req, res) => {
  await cancelOrder(positiveId(req.params.id, "order ID"));
  res.json({ message: "Order cancelled and stock restored successfully." });
}));

app.use((error, req, res, next) => {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message });
  }

  console.error("Unhandled API error", error);
  return res.status(500).json({ message: "An unexpected server error occurred." });
});

async function start() {
  await query("SELECT 1");

  const server = app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start().catch(async (error) => {
  console.error("Could not start the server:", error.message);
  await closePool();
  process.exit(1);
});
