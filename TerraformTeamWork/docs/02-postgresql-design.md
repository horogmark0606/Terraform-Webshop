# PostgreSQL design

## Tables

```text
customers 1 -- * orders 1 -- * order_items * -- 1 products
```

- `customers` holds reusable customer identity data.
- `orders` stores the customer relationship and immutable checkout snapshots.
- `order_items` stores the ordered quantity and snapshots the product name and unit price.
- `products` remains available for sale while `is_active = true`; products are archived instead of physically deleted after they appear in an order.

## Why snapshots are needed

Product names, prices, customer names and addresses can change. An order must still describe what was bought and what price was paid at checkout. `order_items` therefore stores `product_name` and `unit_price`, while `orders` stores customer and shipping snapshots.

## Transaction rule for checkout

A future `POST /api/orders` implementation must use one database transaction:

1. validate the request;
2. lock or atomically decrement each product only when enough stock exists;
3. upsert the customer;
4. create the order and its order items;
5. commit, or roll back every change on any failure.

The stock update must use a condition such as `stock >= requested_quantity`; never read stock and write a calculated value in separate, unprotected queries.

## API compatibility

The frontend can continue to call the same `/api/*` routes during the first migration. The backend repository layer changes from JSON file operations to parameterized PostgreSQL queries. This keeps the UI migration small and testable.

## Terraform boundary

Terraform will later create the database infrastructure (RDS, subnet group, security groups and secrets integration). It should not create business rows such as products or orders. Schema migrations run from the application delivery workflow after the database exists.
