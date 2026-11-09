# SQL runtime and edge cases

## Lifecycle rules

| Operation | Behaviour |
| --- | --- |
| Create product | Validates name, price, stock and image path before insertion. Zero stock is allowed. |
| Update product | Only supported fields may change; unknown fields are rejected. |
| Delete product | Archives it with `is_active = false`; historical order rows remain valid. |
| Create order | Uses one transaction, atomically decrements stock and writes the order. |
| Duplicate basket rows | Quantities for the same product are combined before checkout. |
| Insufficient stock | The transaction is rolled back; no partial order or stock change remains. |
| Cancel order | Restores stock and changes status to `cancelled`; it does not erase audit history. |
| Cancel fulfilled order | Rejected with a conflict response. |

## Security and extensibility

- All SQL values are parameterized; user input is never interpolated into SQL.
- Product and order snapshots protect historical order data from later edits.
- The database uses a pool and a health endpoint (`GET /health`) for deployment checks.
- Credentials are supplied by environment variables locally and later by AWS secret delivery, never Terraform variables committed to Git.
- Terraform will provision the database service later but will not own application data or run business migrations.
