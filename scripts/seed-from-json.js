require("dotenv").config();

const { readFile } = require("fs/promises");
const path = require("path");
const { closePool, transaction } = require("../TerraformTeamWork/database/db");

const rootDirectory = path.join(__dirname, "..");

async function readJson(relativePath) {
  const content = await readFile(path.join(rootDirectory, relativePath), "utf8");
  return JSON.parse(content);
}

async function resetIdentitySequence(client, tableName) {
  await client.query(`
    SELECT setval(
      pg_get_serial_sequence('${tableName}', 'id'),
      COALESCE((SELECT MAX(id) FROM ${tableName}), 1),
      TRUE
    )
  `);
}

async function run() {
  const [products, orders] = await Promise.all([
    readJson("data/products.json"),
    readJson("data/orders.json"),
  ]);

  await transaction(async (client) => {
    for (const product of products) {
      await client.query(`
        INSERT INTO products (
          id, name, description, price, stock, image_path, is_active
        )
        OVERRIDING SYSTEM VALUE
        VALUES ($1, $2, $3, $4, $5, $6, TRUE)
        ON CONFLICT (id)
        DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          price = EXCLUDED.price,
          stock = EXCLUDED.stock,
          image_path = EXCLUDED.image_path,
          is_active = TRUE
      `, [
        product.id,
        product.name,
        product.description || "",
        product.price,
        product.stock,
        product.image || "",
      ]);
    }

    await resetIdentitySequence(client, "products");

    const productResult = await client.query(`
      SELECT id::integer AS id, name, price
      FROM products
    `);
    const productsById = new Map(productResult.rows.map((product) => [product.id, product]));

    for (const order of orders) {
      const customerResult = await client.query(`
        INSERT INTO customers (email, full_name)
        VALUES ($1, $2)
        ON CONFLICT (lower(email))
        DO UPDATE SET
          email = EXCLUDED.email,
          full_name = EXCLUDED.full_name
        RETURNING id
      `, [order.customerEmail.trim().toLowerCase(), order.customerName.trim()]);

      await client.query(`
        INSERT INTO orders (
          id,
          customer_id,
          customer_name_snapshot,
          customer_email_snapshot,
          shipping_address,
          status
        )
        OVERRIDING SYSTEM VALUE
        VALUES ($1, $2, $3, $4, $5, 'placed')
        ON CONFLICT (id)
        DO UPDATE SET
          customer_id = EXCLUDED.customer_id,
          customer_name_snapshot = EXCLUDED.customer_name_snapshot,
          customer_email_snapshot = EXCLUDED.customer_email_snapshot,
          shipping_address = EXCLUDED.shipping_address,
          status = 'placed'
      `, [
        order.id,
        customerResult.rows[0].id,
        order.customerName.trim(),
        order.customerEmail.trim().toLowerCase(),
        order.customerAddress.trim(),
      ]);

      await client.query("DELETE FROM order_items WHERE order_id = $1", [order.id]);

      for (const item of order.items) {
        const product = productsById.get(item.id);

        if (!product) {
          throw new Error(
            `Order ${order.id} refers to missing product ${item.id}.`,
          );
        }

        await client.query(`
          INSERT INTO order_items (
            order_id,
            product_id,
            product_name_snapshot,
            unit_price,
            quantity
          )
          VALUES ($1, $2, $3, $4, $5)
        `, [order.id, product.id, product.name, product.price, item.quantity]);
      }
    }

    await resetIdentitySequence(client, "orders");
  });

  console.log("JSON demo data was imported into PostgreSQL.");
}

run()
  .catch((error) => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(closePool);
