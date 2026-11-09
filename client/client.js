let cart = [];
let products = [];

const productsDiv = document.getElementById("products");

async function loadProducts() {
  const response = await fetch("/api/products");
  products = await response.json();

  displayProducts(products);
}

loadProducts();

function displayProducts(products) {
  productsDiv.innerHTML = "";

  products.forEach((product) => {
    const div = document.createElement("div");

    div.innerHTML = `
      <h3>${product.name}</h3>
      <img src="${product.image || "https://via.placeholder.com/200"}"
           alt="${product.name}"
           class="product-img">
      <p>${product.description}</p>
      <p>Price: $${product.price}</p>
      <p>Stock: ${product.stock}</p>

      <button onclick="addToCart(${product.id})">
        Add to cart
      </button>

      <hr>
    `;

    productsDiv.appendChild(div);
  });
}

function addToCart(id) {
  const product = products.find((product) => product.id === id);
  const existing = cart.find((item) => item.id === id);

  if (existing) {
    if (existing.quantity < product.stock) {
      existing.quantity++;
    }
  } else if (product.stock > 0) {
    cart.push({
      id,
      quantity: 1,
    });
  }

  displayCart();
}

function removeFromCart(id) {
  const existing = cart.find((item) => item.id === id);

  if (!existing) {
    return;
  }

  if (existing.quantity > 1) {
    existing.quantity--;
  } else {
    const index = cart.findIndex((item) => item.id === id);
    cart.splice(index, 1);
  }

  displayCart();
}

const cartDiv = document.getElementById("cart");
const totalText = document.getElementById("total");

function displayCart() {
  cartDiv.innerHTML = "";

  let total = 0;

  cart.forEach((item) => {
    const product = products.find((product) => product.id === item.id);

    total += product.price * item.quantity;

    cartDiv.innerHTML += `
      <p>
        <button onclick="removeFromCart(${item.id})">-</button>
        ${product.name}
        🛒${item.quantity}
        <button onclick="addToCart(${item.id})">+</button>
      </p>
    `;
  });

  totalText.textContent = `Total: $${total}💰`;
}

function checkOutModal() {
  const modal = document.getElementById("checkout-modal");
  modal.classList.remove("hidden");
}

function closeCheckOutModal() {
  const modal = document.getElementById("checkout-modal");
  modal.classList.add("hidden");
}

document.getElementById("checkoutBtn").addEventListener("click", checkOutModal);

document.getElementById("place-order-btn").addEventListener("click", checkout);

document
  .getElementById("close-checkout-btn")
  .addEventListener("click", closeCheckOutModal);

async function checkout() {
  console.log("checkout started");

  const customerName = document.getElementById("customer-name").value;

  if (!customerName.trim()) {
    alert("Name is required.");
    return;
  }

  const customerEmail = document.getElementById("customer-email").value;

  if (!customerEmail.trim()) {
    alert("Email is required.");
    return;
  }

  const customerAddress = document.getElementById("customer-address").value;

  if (!customerAddress.trim()) {
    alert("Address is required.");
    return;
  }

  const response = await fetch("/api/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      customerName,
      customerEmail,
      customerAddress,
      items: cart,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    alert(data.message);
    return;
  }

  alert("The delivery guy is comming soon..hehe!👀");

  cart = [];
  displayCart();
  await loadProducts();
}
