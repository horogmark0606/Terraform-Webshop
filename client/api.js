export async function getProducts() {
  const response = await fetch("/api/products");

  if (!response.ok) {
    throw new Error("Could not load products.");
  }

  return response.json();
}

export async function getOrders() {
  const response = await fetch("/api/orders");

  if (!response.ok) {
    throw new Error("Could not load orders.");
  }

  return await response.json();
}

export async function deleteOrder(id) {
  const response = await fetch(`/api/orders/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error("Could not delete order.");
  }

  return await response.json();
}

export async function createProduct(product) {
  const response = await fetch("/api/products", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(product),
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not create product.");
  }

  return data.product;
}

export async function updateProduct(id, product) {
  const response = await fetch(`/api/products/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(product),
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not apply the changes.");
  }

  return data.product;
}

export async function deleteProductById(id) {
  const response = await fetch(`/api/products/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error("Could not delete product.");
  }

  return await response.json();
}
