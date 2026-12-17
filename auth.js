const STORAGE_USERS = "shoplane_users";
const STORAGE_SESSION = "shoplane_session";

function getUsers() {
    const saved = JSON.parse(localStorage.getItem(STORAGE_USERS) || "null");
    if (saved) return saved;

    const demoUsers = [
        { id: "user-demo", name: "Demo User", email: "user@shoplane.com", password: "user123", role: "user" },
        { id: "seller-demo", name: "Demo Seller", email: "seller@shoplane.com", password: "seller123", role: "seller" }
    ];
    localStorage.setItem(STORAGE_USERS, JSON.stringify(demoUsers));
    return demoUsers;
}

function setSession(user) {
    localStorage.setItem(STORAGE_SESSION, JSON.stringify({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    }));
}

function login(email, password, role) {
    return getUsers().find(function(user) {
        return user.email.toLowerCase() === email.toLowerCase()
            && user.password === password
            && user.role === role;
    });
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
    const user = login(email, password, role);

    if (!user) {
        document.getElementById("loginError").textContent =
            "Email, password, or account type is incorrect.";
        return;
    }

    setSession(user);
    window.location.href = role === "seller" ? "seller.html" : "index.html";
});

signupForm.addEventListener("submit", function(event) {
    event.preventDefault();
    const name = document.getElementById("signupName").value.trim();
    const role = document.getElementById("signupRole").value;
    const email = document.getElementById("signupEmail").value.trim().toLowerCase();
    const password = document.getElementById("signupPassword").value;
    const users = getUsers();

    if (users.some(function(user) {
        return user.email.toLowerCase() === email;
    })) {
        document.getElementById("signupError").textContent =
            "An account already exists with this email.";
        return;
    }

    const user = {
        id: "account-" + Date.now(),
        name: name,
        email: email,
        password: password,
        role: role
    };
    users.push(user);
    localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
    setSession(user);
    window.location.href = role === "seller" ? "seller.html" : "index.html";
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
