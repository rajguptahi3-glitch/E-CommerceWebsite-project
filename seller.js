const SESSION_KEY = "shoplane_session";
const TOKEN_KEY = "shoplane_token";

const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
if (!session || session.role !== "seller") {
    window.location.href = "auth.html";
} else {
    document.getElementById("sellerName").textContent = session.name;
}

const token = localStorage.getItem(TOKEN_KEY);

function apiRequest(url, options) {
    options = options || {};
    options.headers = Object.assign({}, options.headers, {
        Authorization: "Bearer " + token
    });
    return fetch(url, options).then(function(response) {
        return response.json().then(function(body) {
            if (!response.ok) throw new Error(body.error || "Request failed.");
            return body;
        });
    });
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
    const image = document.getElementById("productImage").value.trim();
    const product = {
        name: document.getElementById("productName").value.trim(),
        brand: document.getElementById("productBrand").value.trim(),
        price: Number(document.getElementById("productPrice").value),
        isAccessory: document.getElementById("productCategory").value === "true",
        description: document.getElementById("productDescription").value.trim(),
        preview: image
    };
    apiRequest("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(product)
    }).then(function() {
        event.target.reset();
        document.getElementById("productError").textContent =
            "Product published successfully.";
    }).catch(function(error) {
        document.getElementById("productError").textContent = error.message;
    });
});

function renderProducts() {
    const container = document.getElementById("sellerProducts");
    apiRequest("/api/products").then(function(products) {
        return products.filter(function(product) {
            return product.sellerId === session.id;
        });
    }).then(function(products) {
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
            apiRequest("/api/products/" + encodeURIComponent(button.dataset.id), {
                method: "DELETE"
            }).then(function() {
                renderProducts();
            });
        });
    });
    }).catch(function(error) {
        container.innerHTML = "<p>" + error.message + "</p>";
    });
}

function renderOrders() {
    const container = document.getElementById("sellerOrders");
    apiRequest("/api/seller/orders").then(function(orders) {
    if (!orders.length) {
        container.innerHTML = "<p>No orders have been placed yet.</p>";
        return;
    }
    container.innerHTML = orders.map(function(order) {
        const items = order.items;
        return '<article class="seller-order-card"><h3>' +
            order.id + '</h3><p>Customer: ' + order.customerName +
            '</p><p>' + items.map(function(item) {
                return item.name + " x " + item.quantity;
            }).join(", ") + '</p></article>';
    }).join("");
    }).catch(function(error) {
        container.innerHTML = "<p>" + error.message + "</p>";
    });
}

document.getElementById("sellerLogout").addEventListener("click", function() {
    apiRequest("/api/auth/logout", { method: "POST" }).finally(function() {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(TOKEN_KEY);
        window.location.href = "auth.html";
    });
});
