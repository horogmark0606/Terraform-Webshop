# Mark's Place - Full-Stack Webshop

A full-stack webshop application built with vanilla JavaScript, Node.js/Express, and PostgreSQL. It provides a customer-facing catalog and checkout flow, alongside lightweight product and order management screens.

The project focuses on practical backend fundamentals: REST APIs, input validation, database migrations, transactional order processing, and containerised local development.

## Features

- Browse a product catalog and add products to a cart
- Place orders with customer and shipping details
- Manage products through a dedicated editor: create, update, and archive products
- View placed orders and cancel an order when necessary
- Restore stock automatically when an order is cancelled
- Validate API input and return meaningful HTTP errors
- Prevent overselling through transactional stock updates
- Run PostgreSQL locally with Docker Compose
- Seed the database with demo products and orders

## Tech Stack

| Area | Technologies |
| --- | --- |
| Frontend | HTML, CSS, vanilla JavaScript |
| Backend | Node.js, Express |
| Database | PostgreSQL |
| Local infrastructure | Docker Compose |
| Database access | `pg` connection pool and parameterised SQL queries |

## Architecture

```text
Browser
  |
  |  static files + REST requests
  v
Express server (Node.js)
  |
  |  parameterised SQL + transactions
  v
PostgreSQL (Docker container)
```

The frontend is served by Express. The API layer validates request data before delegating persistence and transaction handling to the PostgreSQL repository layer.

## Project Structure

```text
.
├── client/                         # Customer, product editor, and order-management UI
├── data/                           # Demo products and orders for seeding
├── scripts/
│   ├── migrate.js                  # Applies versioned SQL migrations
│   └── seed-from-json.js           # Imports demo data into PostgreSQL
├── TerraformTeamWork/
│   └── database/
│       ├── db.js                   # PostgreSQL pool and transaction helper
│       ├── store.js                # Product and order data-access operations
│       └── migrations/             # Database schema migrations
├── compose.yaml                    # Local PostgreSQL service
└── server.js                       # Express application and REST API routes
```

## Getting Started

### Prerequisites

- Node.js 18 or later
- Docker Desktop (or Docker Engine with Docker Compose)

### Run locally

1. Clone the repository and enter the project directory.

   ```bash
   git clone https://github.com/horogmark0606/Terraform-Webshop.git
   cd Terraform-Webshop
   ```

2. Create a local environment file.

   **macOS/Linux**

   ```bash
   cp .env.example .env
   ```

   **PowerShell**

   ```powershell
   Copy-Item .env.example .env
   ```

3. Start PostgreSQL.

   ```bash
   docker compose up -d
   ```

4. Install dependencies, apply the database schema, and load demo data.

   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   ```

5. Start the development server.

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000) in a browser.

The health endpoint is available at [http://localhost:3000/health](http://localhost:3000/health).

## API Overview

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Checks application and database connectivity |
| `GET` | `/api/products` | Lists active products |
| `POST` | `/api/products` | Creates a product |
| `PUT` | `/api/products/:id` | Updates a product |
| `DELETE` | `/api/products/:id` | Archives a product instead of deleting it permanently |
| `GET` | `/api/orders` | Lists placed orders |
| `POST` | `/api/orders` | Creates an order and decreases stock atomically |
| `DELETE` | `/api/orders/:id` | Cancels an order and restores its stock |

Example request for creating a product:

```http
POST /api/products
Content-Type: application/json

{
  "name": "Mystery box",
  "price": 69,
  "description": "It could be anything, even a ship.",
  "stock": 6,
  "image": ""
}
```

## Data Integrity Notes

- Orders are created in a PostgreSQL transaction.
- Stock is decremented only if sufficient inventory is available.
- A consistent product-lock order is used to reduce deadlock risk when carts contain the same products.
- Cancelling a placed order restores its reserved stock in the same transaction.
- Products are archived with an `is_active` flag, preserving order history.

## Useful Commands

```bash
npm run dev          # Start with nodemon
npm start            # Start the server normally
npm run db:migrate   # Apply database migrations
npm run db:seed      # Seed demo data
docker compose down  # Stop the local database container
```

## Future Improvements

- Add automated unit and integration tests
- Add authentication and role-based access control for the editor
- Persist carts for returning users
- Add product search, filtering, and pagination
- Add CI checks for linting and tests

## Author

Márk Horog - [GitHub](https://github.com/horogmark0606) | [LinkedIn](https://www.linkedin.com/in/m%C3%A1rk-horog-33b29441b/)
