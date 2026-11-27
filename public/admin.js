const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const logoutButton = document.getElementById("logout-button");

const petForm = document.getElementById("pet-form");
const petMessage = document.getElementById("pet-message");
const adminPets = document.getElementById("admin-pets");
const adminBookings = document.getElementById("admin-bookings");

const tabs = document.querySelectorAll(".tab");
const petsTab = document.getElementById("pets-tab");
const bookingsTab = document.getElementById("bookings-tab");

function formatPrice(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function getFirstPhoto(photo) {
  return photo.split(",")[0];
}

async function checkLogin() {
  try {
    const response = await fetch("/api/admin/pets");

    if (response.ok) {
      loginSection.classList.add("hidden");
      dashboardSection.classList.remove("hidden");
      logoutButton.classList.remove("hidden");

      loadPets();
      loadBookings();
    }
  } catch (error) {
    // Stay on login screen
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  loginMessage.textContent = "";
  loginMessage.className = "message";

  const email = document.getElementById("admin-email").value.trim();
  const password = document.getElementById("admin-password").value;

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password
      })
    });

    const result = await response.json();

    if (!response.ok) {
      loginMessage.textContent = result.error || "Login failed.";
      loginMessage.classList.add("error");
      return;
    }

    loginSection.classList.add("hidden");
    dashboardSection.classList.remove("hidden");
    logoutButton.classList.remove("hidden");

    loadPets();
    loadBookings();
  } catch (error) {
    loginMessage.textContent = "Network error. Please try again.";
    loginMessage.classList.add("error");
  }
});

logoutButton.addEventListener("click", async () => {
  await fetch("/api/admin/logout", {
    method: "POST"
  });

  location.reload();
});

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((item) => item.classList.remove("active"));
    tab.classList.add("active");

    if (tab.dataset.tab === "pets") {
      petsTab.classList.remove("hidden");
      bookingsTab.classList.add("hidden");
    } else {
      petsTab.classList.add("hidden");
      bookingsTab.classList.remove("hidden");
    }
  });
});

petForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  petMessage.textContent = "";
  petMessage.className = "message";

  const photoInput = document.getElementById("pet-photos");

  if (!photoInput.files || photoInput.files.length === 0) {
    petMessage.textContent = "Please select at least one photo.";
    petMessage.classList.add("error");
    return;
  }

  const formData = new FormData();
  formData.append("name", document.getElementById("pet-name").value);
  formData.append("type", document.getElementById("pet-type").value);
  formData.append("breed", document.getElementById("pet-breed").value);
  formData.append("age", document.getElementById("pet-age").value);
  formData.append("training", document.getElementById("pet-training").value);
  formData.append("price", document.getElementById("pet-price").value);
  formData.append("description", document.getElementById("pet-description").value);

  for (const photo of photoInput.files) {
    formData.append("photos", photo);
  }

  try {
    const response = await fetch("/api/admin/pets", {
      method: "POST",
      body: formData
    });

    const result = await response.json();

    if (!response.ok) {
      petMessage.textContent = result.error || "Could not add pet.";
      petMessage.classList.add("error");
      return;
    }

    petMessage.textContent = "Pet added successfully.";
    petMessage.classList.add("success");
    petForm.reset();

    loadPets();
  } catch (error) {
    petMessage.textContent = "Network error. Please try again.";
    petMessage.classList.add("error");
  }
});

async function loadPets() {
  try {
    const response = await fetch("/api/admin/pets");
    const pets = await response.json();

    adminPets.innerHTML = "";

    pets.forEach((pet) => {
      const firstPhoto = getFirstPhoto(pet.photo);
      const photoCount = pet.photo.split(",").length;

      const item = document.createElement("div");
      item.className = "admin-item";

      item.innerHTML = `
        <img src="/${firstPhoto}" alt="${pet.name}">
        <div>
          <strong>${pet.name}</strong>
          <p>${pet.type} • ${pet.breed} • ${pet.age}</p>
          <p>${formatPrice(pet.price_cents)} • ${photoCount} photo${photoCount === 1 ? "" : "s"}</p>
          <p>${pet.available ? "Available" : "Unavailable"}</p>
        </div>
        <button class="button small danger" data-id="${pet.id}">Remove</button>
      `;

      adminPets.appendChild(item);
    });

    adminPets.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", async () => {
        await fetch(`/api/admin/pets/${button.dataset.id}`, {
          method: "DELETE"
        });

        loadPets();
      });
    });
  } catch (error) {
    adminPets.innerHTML = "<p>Unable to load pets.</p>";
  }
}

async function loadBookings() {
  try {
    const response = await fetch("/api/admin/bookings");
    const bookings = await response.json();

    adminBookings.innerHTML = "";

    if (bookings.length === 0) {
      adminBookings.innerHTML = "<p>No bookings yet.</p>";
      return;
    }

    bookings.forEach((booking) => {
      const firstPhoto = getFirstPhoto(booking.photo);

      const item = document.createElement("div");
      item.className = "admin-item";

      item.innerHTML = `
        <img src="/${firstPhoto}" alt="${booking.pet_name}">
        <div>
          <strong>${booking.pet_name}</strong>
          <p>Customer: ${booking.customer_name} • ${booking.email} • ${booking.phone}</p>
          <p>Delivery: ${booking.address}, ${booking.city}, ${booking.state} ${booking.zip}</p>
          <p>Binance UID: ${booking.customer_binance_uid}</p>
          <p>Transaction / Order ID: ${booking.binance_tx_id}</p>
          <p>Amount: ${formatPrice(booking.amount_cents)}</p>
          <p>Status: <span class="status">${booking.payment_status}</span></p>
        </div>
        <div class="admin-actions">
          <button class="button small success" data-action="paid" data-id="${booking.id}">Mark Paid</button>
          <button class="button small danger" data-action="reject" data-id="${booking.id}">Reject</button>
        </div>
      `;

      adminBookings.appendChild(item);
    });

    adminBookings.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", async () => {
        const action = button.dataset.action;
        const id = button.dataset.id;

        await fetch(`/api/admin/bookings/${id}/${action}`, {
          method: "PATCH"
        });

        loadBookings();
      });
    });
  } catch (error) {
    adminBookings.innerHTML = "<p>Unable to load bookings.</p>";
  }
}

checkLogin();