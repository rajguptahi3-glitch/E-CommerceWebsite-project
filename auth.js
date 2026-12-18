const STORAGE_SESSION = "shoplane_session";
const STORAGE_TOKEN = "shoplane_token";

const existingSession = JSON.parse(localStorage.getItem(STORAGE_SESSION) || "null");
if (existingSession) {
    window.location.replace(existingSession.role === "seller" ? "seller.html" : "index.html");
}

function setSession(user) {
    localStorage.setItem(STORAGE_SESSION, JSON.stringify({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    }));
}

async function apiRequest(url, options) {
    const response = await fetch(url, options);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Request failed.");
    return body;
}

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

document.querySelectorAll(".auth-tab").forEach(function(tab) {
    tab.addEventListener("click", function() {
        document.querySelectorAll(".auth-tab").forEach(function(item) {
            item.classList.remove("active");
        });
        tab.classList.add("active");
        loginForm.classList.toggle("hidden", tab.dataset.tab !== "login");
        signupForm.classList.toggle("hidden", tab.dataset.tab !== "signup");
    });
});

loginForm.addEventListener("submit", function(event) {
    event.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    const role = document.getElementById("loginRole").value;
    apiRequest("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role })
    }).then(function(result) {
        setSession(result.user);
        localStorage.setItem(STORAGE_TOKEN, result.token);
        window.location.href = role === "seller" ? "seller.html" : "index.html";
    }).catch(function(error) {
        document.getElementById("loginError").textContent = error.message;
    });
});

signupForm.addEventListener("submit", function(event) {
    event.preventDefault();
    const name = document.getElementById("signupName").value.trim();
    const role = document.getElementById("signupRole").value;
    const email = document.getElementById("signupEmail").value.trim().toLowerCase();
    const password = document.getElementById("signupPassword").value;
    apiRequest("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role })
    }).then(function(result) {
        setSession(result.user);
        localStorage.setItem(STORAGE_TOKEN, result.token);
        window.location.href = role === "seller" ? "seller.html" : "index.html";
    }).catch(function(error) {
        document.getElementById("signupError").textContent = error.message;
    });
});

document.querySelectorAll(".demo-button").forEach(function(button) {
    button.addEventListener("click", function() {
        const isUser = button.dataset.role === "user";
        document.querySelector('[data-tab="login"]').click();
        document.getElementById("loginRole").value = isUser ? "user" : "seller";
        document.getElementById("loginEmail").value =
            isUser ? "user@shoplane.com" : "seller@shoplane.com";
        document.getElementById("loginPassword").value =
            isUser ? "user123" : "seller123";
    });
});
