const { query, transaction } = require("./db");

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const productColumns = {
  name: "name",
  description: "description",
  price: "price",
  stock: "stock",
  image: "image_path",
};

const productProjection = `
  id::integer AS id,
  name,
  description,
  price::float8 AS price,
  stock,
  image_path AS image
`;

async function listProducts() {
  const result = await query(`
    SELECT ${productProjection}
    FROM products
    WHERE is_active = TRUE
    ORDER BY id
  `);

  return result.rows;
}

async function createProduct(product) {
  const result = await query(`
    INSERT INTO products (name, description, price, stock, image_path)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING ${productProjection}
  `, [product.name, product.description, product.price, product.stock, product.image]);

  return result.rows[0];
}

async function updateProduct(id, updates) {
  const assignments = [];
  const values = [];

  for (const [field, column] of Object.entries(productColumns)) {
    if (Object.hasOwn(updates, field)) {
      values.push(updates[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  if (assignments.length === 0) {
    throw new HttpError(400, "At least one product field must be provided.");
  }

  values.push(id);
  const result = await query(`
    UPDATE products
    SET ${assignments.join(", ")}
    WHERE id = $${values.length} AND is_active = TRUE
    RETURNING ${productProjection}
  `, values);

  if (result.rowCount === 0) {
    throw new HttpError(404, "Product not found.");
  }

  return result.rows[0];
}

async function archiveProduct(id) {
  const result = await query(`
    UPDATE products
    SET is_active = FALSE
    WHERE id = $1 AND is_active = TRUE
    RETURNING id::integer AS id
  `, [id]);

  if (result.rowCount === 0) {
    throw new HttpError(404, "Product not found.");
  }
}

function normalizeOrderRows(rows) {
  return rows.map((row) => ({
    ...row,
    items: Array.isArray(row.items) ? row.items : JSON.parse(row.items),
  }));
}

async function listOrders() {
  const result = await query(`
    SELECT
      o.id::integer AS id,
      o.customer_name_snapshot AS "customerName",
      o.customer_email_snapshot AS "customerEmail",
      o.shipping_address AS "customerAddress",
      COALESCE(
        json_agg(
          json_build_object(
            'id', oi.product_id::integer,
            'quantity', oi.quantity,
            'name', oi.product_name_snapshot,
            'unitPrice', oi.unit_price::float8
          )
          ORDER BY oi.product_id
        ) FILTER (WHERE oi.order_id IS NOT NULL),
        '[]'::json
      ) AS items
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE o.status = 'placed'
    GROUP BY o.id
    ORDER BY o.created_at DESC, o.id DESC
  `);

  return normalizeOrderRows(result.rows);
}

async function createOrder(order) {
  return transaction(async (client) => {
    const purchasedProducts = [];

    // A stable lock order prevents two baskets containing the same products
    // from deadlocking each other in opposite order.
    const items = [...order.items].sort((left, right) => left.id - right.id);

    for (const item of items) {
      const productResult = await client.query(`
        UPDATE products
        SET stock = stock - $1
        WHERE id = $2
          AND is_active = TRUE
          AND stock >= $1
        RETURNING id::integer AS id, name, price::float8 AS price
      `, [item.quantity, item.id]);

      if (productResult.rowCount === 0) {
        const existingProduct = await client.query(`
          SELECT is_active, stock
          FROM products
          WHERE id = $1
        `, [item.id]);

        if (existingProduct.rowCount === 0) {
          throw new HttpError(404, `Product with id ${item.id} was not found.`);
        }

        if (!existingProduct.rows[0].is_active) {
          throw new HttpError(409, `Product with id ${item.id} is no longer available.`);
        }

        throw new HttpError(409, `Not enough stock for product with id ${item.id}.`);
      }

      purchasedProducts.push({
        ...productResult.rows[0],
        quantity: item.quantity,
      });
    }

    const customerResult = await client.query(`
      INSERT INTO customers (email, full_name)
      VALUES ($1, $2)
      ON CONFLICT (lower(email))
      DO UPDATE SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name
      RETURNING id
    `, [order.customerEmail, order.customerName]);

    const orderResult = await client.query(`
      INSERT INTO orders (
        customer_id,
        customer_name_snapshot,
        customer_email_snapshot,
        shipping_address
      )
      VALUES ($1, $2, $3, $4)
      RETURNING id::integer AS id
    `, [
      customerResult.rows[0].id,
      order.customerName,
      order.customerEmail,
      order.customerAddress,
    ]);

    const createdOrder = orderResult.rows[0];

    for (const product of purchasedProducts) {
      await client.query(`
        INSERT INTO order_items (
          order_id,
          product_id,
          product_name_snapshot,
          unit_price,
          quantity
        )
        VALUES ($1, $2, $3, $4, $5)
      `, [
        createdOrder.id,
        product.id,
        product.name,
        product.price,
        product.quantity,
      ]);
    }

    return {
      id: createdOrder.id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerAddress: order.customerAddress,
      items: purchasedProducts.map((product) => ({
        id: product.id,
        quantity: product.quantity,
        name: product.name,
        unitPrice: product.price,
      })),
    };
  });
}

async function cancelOrder(id) {
  return transaction(async (client) => {
    const orderResult = await client.query(`
      SELECT id, status
      FROM orders
      WHERE id = $1
      FOR UPDATE
    `, [id]);

    if (orderResult.rowCount === 0) {
      throw new HttpError(404, "Order not found.");
    }

    if (orderResult.rows[0].status !== "placed") {
      throw new HttpError(409, "Only a placed order can be cancelled.");
    }

    const itemsResult = await client.query(`
      SELECT product_id, quantity
      FROM order_items
      WHERE order_id = $1
      ORDER BY product_id
    `, [id]);

    for (const item of itemsResult.rows) {
      await client.query(`
        UPDATE products
        SET stock = stock + $1
        WHERE id = $2
      `, [item.quantity, item.product_id]);
    }

    await client.query(`
      UPDATE orders
      SET status = 'cancelled'
      WHERE id = $1
    `, [id]);
  });
}

module.exports = {
  HttpError,
  archiveProduct,
  cancelOrder,
  createOrder,
  createProduct,
  listOrders,
  listProducts,
  updateProduct,
};
