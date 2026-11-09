# Current system audit

## What exists today

- `client/` is a static browser frontend.
- `server.js` is an Express API and also serves the frontend.
- `data/products.json` and `data/orders.json` are the current persistence layer.
- The API supports listing, creating, updating and deleting products, plus creating, listing and deleting orders.

## Current API contract

| Endpoint | Purpose |
| --- | --- |
| `GET /api/products` | List products |
| `POST /api/products` | Create a product |
| `PUT /api/products/:id` | Update a product |
| `DELETE /api/products/:id` | Delete a product |
| `GET /api/orders` | List orders |
| `POST /api/orders` | Create an order and reduce stock |
| `DELETE /api/orders/:id` | Delete an order |

## Migration observations

- Product records currently contain `id`, `name`, `price`, `description`, `stock` and `image`.
- Order records contain customer details and an array of `{ id, quantity }` items.
- JSON files have no concurrent-write protection. An order currently writes stock and the order in separate operations, so a failure or two simultaneous purchases can leave inconsistent data.
- An order currently does not retain the product name or price at the time it was placed. A later product edit would change the historical interpretation of the order.
- Hard-deleting a product would make historical order references unsafe once SQL foreign keys are introduced.

## Deliberate migration boundary

The first SQL migration creates the schema only. Existing JSON data remains untouched until a reviewed import or seed script is added. This avoids accidentally importing demo or personal data into a shared AWS database.
