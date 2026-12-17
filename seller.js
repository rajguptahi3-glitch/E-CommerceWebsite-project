const SESSION_KEY = "shoplane_session";
const SELLER_PRODUCTS_KEY = "shoplane_seller_products";
const ORDERS_KEY = "shoplane_orders";

const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
if (!session || session.role !== "seller") {
    window.location.href = "auth.html";
} else {
    document.getElementById("sellerName").textContent = session.name;
}

function getSellerProducts() {
    return JSON.parse(localStorage.getItem(SELLER_PRODUCTS_KEY) || "[]");
}

function getOrders() {
    return JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
}

document.querySelectorAll(".seller-nav").forEach(function(button) {
    button.addEventListener("click", function() {
        document.querySelectorAll(".seller-nav").forEach(function(item) {
            item.classList.remove("active");
        });
        button.classList.add("active");
        document.querySelectorAll(".seller-view").forEach(function(view) {
            view.classList.add("hidden");
        });
        document.getElementById(button.dataset.view + "View").classList.remove("hidden");
        if (button.dataset.view === "products") renderProducts();
        if (button.dataset.view === "orders") renderOrders();
    });
});

document.getElementById("productForm").addEventListener("submit", function(event) {
    event.preventDefault();
    const products = getSellerProducts();
    const image = document.getElementById("productImage").value.trim();
    const product = {
        id: "seller-" + Date.now(),
        name: document.getElementById("productName").value.trim(),
        brand: document.getElementById("productBrand").value.trim(),
        price: Number(document.getElementById("productPrice").value),
        isAccessory: document.getElementById("productCategory").value === "true",
        description: document.getElementById("productDescription").value.trim(),
        preview: image || "https://placehold.co/600x800/e8edf5/24324a/png?text=" +
            encodeURIComponent(document.getElementById("productName").value.trim()),
        photos: [image || ""],
        sellerId: session.id,
        sellerName: session.name
    };
    products.push(product);
    localStorage.setItem(SELLER_PRODUCTS_KEY, JSON.stringify(products));
    event.target.reset();
    document.getElementById("productError").textContent =
        "Product published successfully.";
});

function renderProducts() {
    const container = document.getElementById("sellerProducts");
    const products = getSellerProducts().filter(function(product) {
        return product.sellerId === session.id;
    });
    if (!products.length) {
        container.innerHTML = "<p>You have not published any products yet.</p>";
        return;
    }
    container.innerHTML = products.map(function(product) {
        return '<article class="seller-product-card">' +
            '<img src="' + product.preview.replace(/"/g, "&quot;") + '" alt="' +
            product.name.replace(/"/g, "&quot;") + '">' +
            "<h3>" + product.name + "</h3>" +
            "<p>" + product.brand + " - Rs " + product.price + "</p>" +
            '<button class="delete-product" data-id="' + product.id +
            '">Delete</button></article>';
    }).join("");

    container.querySelectorAll(".delete-product").forEach(function(button) {
        button.addEventListener("click", function() {
            const remaining = getSellerProducts().filter(function(product) {
                return product.id !== button.dataset.id;
            });
            localStorage.setItem(SELLER_PRODUCTS_KEY, JSON.stringify(remaining));
            renderProducts();
        });
    });
}

function renderOrders() {
    const container = document.getElementById("sellerOrders");
    const orders = getOrders().filter(function(order) {
        return order.items.some(function(item) {
            return item.sellerId === session.id;
        });
    });
    if (!orders.length) {
        container.innerHTML = "<p>No orders have been placed yet.</p>";
        return;
    }
    container.innerHTML = orders.map(function(order) {
        const items = order.items.filter(function(item) {
            return item.sellerId === session.id;
        });
        return '<article class="seller-order-card"><h3>' +
            order.id + '</h3><p>Customer: ' + order.customerName +
            '</p><p>' + items.map(function(item) {
                return item.name + " x " + item.quantity;
            }).join(", ") + '</p></article>';
    }).join("");
}

document.getElementById("sellerLogout").addEventListener("click", function() {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = "auth.html";
});
