import { getOrders, deleteOrder } from "./api.js";

const ordersList = document.getElementById("orders-list");
const refreshButton = document.getElementById("refresh-btn");

let orders = [];

async function loadOrders() {
  try {
    orders = await getOrders();
    renderOrders();
  } catch (error) {
    console.error(error);
    ordersList.innerHTML = "<p>Could not load orders.</p>";
  }
}

function renderOrders() {
  ordersList.innerHTML = "";

  if (orders.length === 0) {
    ordersList.innerHTML = "<p>No orders found.</p>";
    return;
  }

  orders.forEach((order) => {
    const card = document.createElement("div");
    card.classList.add("order-card");

    const items = order.items
      .map(
        (item) =>
          `<li>Product ID: ${item.id} | Quantity: ${item.quantity}</li>`,
      )
      .join("");

    card.innerHTML = `
      <h3>Order #${order.id}</h3>

      <p><strong>Customer:</strong> ${order.customerName}</p>
      <p><strong>Items:</strong></p>

      <ul>
        ${items}𝄃𝄃𝄂𝄂𝄀𝄁𝄃𝄂𝄂𝄃
      </ul>

      <button class="delete-btn">Delete Order</button>

      <hr>
    `;

    card.querySelector(".delete-btn").addEventListener("click", async () => {
      const confirmed = confirm(`Delete Order #${order.id}?`);

      if (!confirmed) return;

      await deleteOrder(order.id);

      orders = orders.filter((o) => o.id !== order.id);

      renderOrders();
    });

    ordersList.appendChild(card);
  });
}

refreshButton.addEventListener("click", loadOrders);

loadOrders();
