const SESSION_KEY = "shoplane_session";
const TOKEN_KEY = "shoplane_token";

const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
const token = localStorage.getItem(TOKEN_KEY);
if (!session || session.role !== "user") {
    window.location.replace("auth.html");
}

function apiRequest(url, options) {
    options = options || {};
    options.headers = Object.assign({}, options.headers || {}, {
        "Authorization": "Bearer " + token
    });
    return fetch(url, options).then(function(response) {
        return response.json().then(function(body) {
            if (!response.ok) throw new Error(body.error || "Request failed.");
            return body;
        });
    });
}

function renderProfile(user) {
    document.getElementById("profileName").textContent = user.name;
    document.getElementById("profileEmail").textContent = user.email;
    document.getElementById("profileAvatar").textContent =
        user.name.trim().charAt(0).toUpperCase();
    document.getElementById("editName").value = user.name;
    document.getElementById("editEmail").value = user.email;
}

apiRequest("/api/profile").then(renderProfile).catch(function(error) {
    document.getElementById("profileMessage").textContent = error.message;
});

document.getElementById("profileForm").addEventListener("submit", function(event) {
    event.preventDefault();
    const message = document.getElementById("profileMessage");
    message.textContent = "Saving...";
    apiRequest("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: document.getElementById("editName").value,
            email: document.getElementById("editEmail").value,
            password: document.getElementById("editPassword").value
        })
    }).then(function(user) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
        document.getElementById("editPassword").value = "";
        message.textContent = "Profile updated successfully.";
        renderProfile(user);
    }).catch(function(error) {
        message.textContent = error.message;
    });
});

function renderOrders(orders) {
    const container = document.getElementById("orderHistory");
    if (!orders.length) {
        container.innerHTML = "<p>You have not placed any orders yet.</p>";
        return;
    }
    container.innerHTML = orders.map(function(order) {
        const items = order.items.map(function(item) {
            const statusClass = item.status.toLowerCase();
            return "<li><span>" + item.name + " x " + item.quantity +
                "</span><strong class=\"order-status " + statusClass + "\">" +
                item.status + "</strong></li>";
        }).join("");
        return "<article class=\"order-card\">" +
            "<div><h3>" + order.id + "</h3>" +
            "<p>" + new Date(order.created_at).toLocaleString() +
            " - Rs " + order.total + "</p></div>" +
            "<ul>" + items + "</ul></article>";
    }).join("");
}

apiRequest("/api/user/orders").then(renderOrders).catch(function(error) {
    document.getElementById("orderHistory").innerHTML =
        "<p>" + error.message + "</p>";
});

document.getElementById("logoutButton").addEventListener("click", function() {
    apiRequest("/api/auth/logout", { method: "POST" }).finally(function() {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(TOKEN_KEY);
        window.location.replace("auth.html");
    });
});
