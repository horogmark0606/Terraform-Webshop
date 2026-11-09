import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProductById,
} from "./api.js";

const productList = document.getElementById("product-list");

let products = [];
let selectedProduct = null;

const saveButton = document.getElementById("save-btn");
const newButton = document.getElementById("new-btn");
const deleteButton = document.getElementById("delete-btn");
const formMessage = document.getElementById("form-message");

async function loadProducts() {
  products = await getProducts();
  console.log(products);
  renderProductList();
}

function renderProductList() {
  productList.innerHTML = "";

  products.forEach((product) => {
    const li = document.createElement("li");
    li.textContent = product.name;

    li.addEventListener("click", () => {
      fillForm(product);
    });

    productList.appendChild(li);
  });
}

function fillForm(product) {
  selectedProduct = product;
  document.getElementById("name").value = product.name;
  document.getElementById("price").value = product.price;
  document.getElementById("stock").value = product.stock;
  document.getElementById("description").value = product.description;
  document.getElementById("image").value = product.image;
  // Update image preview
  if (product.image) {
    imagePreview.src = product.image;
    imagePreview.style.display = "block";
  } else {
    imagePreview.style.display = "none";
  }
}

// Update preview automatically as you type in the image field
const imageInput = document.getElementById("image");
const imagePreview = document.getElementById("image-preview");
imageInput.addEventListener("input", () => {
  if (imageInput.value.trim() !== "") {
    imagePreview.src = imageInput.value;
    imagePreview.style.display = "block";
  } else {
    imagePreview.style.display = "none";
  }
});

////////////
//SAVE BUTTON
////////////

saveButton.addEventListener("click", saveProduct);

async function saveProduct() {
  formMessage.textContent = "";

  const productData = {
    name: document.getElementById("name").value,

    price: Number(document.getElementById("price").value),

    stock: Number(document.getElementById("stock").value),

    description: document.getElementById("description").value,

    image: document.getElementById("image").value,
  };

  try {
    if (selectedProduct) {
      const updatedProduct = await updateProduct(selectedProduct.id, productData);
      const index = products.findIndex(
        (product) => product.id === selectedProduct.id,
      );

      products[index] = updatedProduct;
      selectedProduct = updatedProduct;
    } else {
      const newProduct = await createProduct(productData);

      products.push(newProduct);
      selectedProduct = newProduct;
    }

    renderProductList();
    formMessage.textContent = "Product saved successfully.";
  } catch (error) {
    formMessage.textContent = error.message;
  }
}

////////////
//NEW BUTTON
////////////

newButton.addEventListener("click", createNewProduct);

function createNewProduct() {
  selectedProduct = null;
  clearForm();
  formMessage.textContent = "Enter the product details, then select Save.";
}

////////////////
//DELETE BUTTON
////////////////

deleteButton.addEventListener("click", deleteProduct);

async function deleteProduct() {
  if (!selectedProduct) {
    alert("Please select a product first");
    return;
  }

  const confirmed = confirm(
    `Are you sure you want to delete ${selectedProduct.name}?`,
  );

  if (!confirmed) {
    return;
  }

  await deleteProductById(selectedProduct.id);

  alert("Product deleted");

  products = products.filter((product) => product.id !== selectedProduct.id);

  selectedProduct = null;

  clearForm();

  renderProductList();
}

function clearForm() {
  document.getElementById("name").value = "";

  document.getElementById("price").value = "";

  document.getElementById("stock").value = "";

  document.getElementById("description").value = "";

  document.getElementById("image").value = "";
  imagePreview.removeAttribute("src");
  imagePreview.style.display = "none";
}

loadProducts();
