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
  const amount = Number(cents || 0) / 100;
  return `$${amount.toFixed(2)}`;
}

function getPhotoField(item) {
  return item.photos || item.photo || "";
}

function getPhotoList(item) {
  const raw = getPhotoField(item);

  if (Array.isArray(raw)) {
    return raw.filter(Boolean);
  }

  return String(raw)
    .split(",")
    .map((photo) => photo.trim())
    .filter(Boolean);
}

function getPhotoUrl(photo) {
  if (!photo) {
    return "";
  }

  if (photo.startsWith("http://") || photo.startsWith("https://")) {
    return photo;
  }

  return `/${photo}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function checkLogin() {
  try {
    const response = await fetch("/api/admin/pets");

    if (response.ok) {
      showDashboard();
    }
  } catch (error) {
    // Stay on login screen
  }
}

function showDashboard() {
  loginSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  logoutButton.classList.remove("hidden");

  loadPets();
  loadBookings();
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

    showDashboard();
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

  if (photoInput.files.length > 10) {
    petMessage.textContent = "Please select up to 10 photos.";
    petMessage.classList.add("error");
    return;
  }

  const formData = new FormData();
  formData.append("name", document.getElementById("pet-name").value.trim());
  formData.append("type", document.getElementById("pet-type").value.trim());
  formData.append("breed", document.getElementById("pet-breed").value.trim());
  formData.append("age", document.getElementById("pet-age").value.trim());
  formData.append("training", document.getElementById("pet-training").value.trim());
  formData.append("price", document.getElementById("pet-price").value);
  formData.append("description", document.getElementById("pet-description").value.trim());

  for (const photo of photoInput.files) {
    formData.append("photos", photo);
  }

  const submitButton = petForm.querySelector("button[type=submit]");
  submitButton.disabled = true;
  submitButton.textContent = "Uploading photos...";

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
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Add Pet";
  }
});

async function loadPets() {
  try {
    const response = await fetch("/api/admin/pets");
    const pets = await response.json();

    adminPets.innerHTML = "";

    if (!Array.isArray(pets) || pets.length === 0) {
      adminPets.innerHTML = "<p>No pets have been added yet.</p>";
      return;
    }

    pets.forEach((pet) => {
      const photos = getPhotoList(pet);
      const firstPhoto = photos[0] || "";
      const photoCount = photos.length;

      const item = document.createElement("div");
      item.className = "admin-item";

      item.innerHTML = `
        ${firstPhoto ? `<img src="${escapeHtml(getPhotoUrl(firstPhoto))}" alt="${escapeHtml(pet.name)}">` : ""}
        <div>
          <strong>${escapeHtml(pet.name)}</strong>
          <p>${escapeHtml(pet.type)} • ${escapeHtml(pet.breed)} • ${escapeHtml(pet.age)}</p>
          <p>${formatPrice(pet.price_cents)} • ${photoCount} photo${photoCount === 1 ? "" : "s"}</p>
          <p>${pet.available ? "Available" : "Unavailable"}</p>
        </div>
        <button class="button small danger" data-id="${escapeHtml(pet.id)}">Remove</button>
      `;

      adminPets.appendChild(item);
    });

    adminPets.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", async () => {
        const id = button.dataset.id;

        if (!confirm("Remove this pet permanently?")) {
          return;
        }

        button.disabled = true;
        button.textContent = "Removing...";

        try {
          const response = await fetch(`/api/admin/pets/${id}`, {
            method: "DELETE"
          });

          if (!response.ok) {
            alert("Could not remove this pet.");
          }
        } catch (error) {
          alert("Network error. Please try again.");
        } finally {
          loadPets();
        }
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

    if (!Array.isArray(bookings) || bookings.length === 0) {
      adminBookings.innerHTML = "<p>No bookings yet.</p>";
      return;
    }

    bookings.forEach((booking) => {
      const photos = getPhotoList(booking);
      const petPhoto = photos[0] || "";
      const proofPhoto = booking.payment_proof_url || "";

      const item = document.createElement("div");
      item.className = "admin-item";

      item.innerHTML = `
        ${petPhoto ? `<img src="${escapeHtml(getPhotoUrl(petPhoto))}" alt="${escapeHtml(booking.pet_name)}">` : ""}
        <div>
          <strong>${escapeHtml(booking.pet_name)}</strong>
          <p>Customer: ${escapeHtml(booking.customer_name)} • ${escapeHtml(booking.email)} • ${escapeHtml(booking.phone)}</p>
          <p>Delivery: ${escapeHtml(booking.address)}, ${escapeHtml(booking.city)}, ${escapeHtml(booking.state)} ${escapeHtml(booking.zip)}</p>
          <p>Delivery date: ${escapeHtml(booking.delivery_date || "Not provided")}</p>
          <p>Payment method: ${escapeHtml(booking.payment_method || "Bitcoin")}</p>
          <p>Amount: ${formatPrice(booking.amount_cents)}</p>
          <p>Status: <span class="status">${escapeHtml(booking.payment_status)}</span></p>

          ${
            proofPhoto
              ? `<p><strong>Payment proof:</strong></p>
                 <a href="${escapeHtml(proofPhoto)}" target="_blank" rel="noopener">
                   <img class="proof-photo" src="${escapeHtml(proofPhoto)}" alt="Payment proof">
                 </a>`
              : "<p>No payment proof uploaded.</p>"
          }
        </div>
        <div class="admin-actions">
          <button class="button small success" data-action="paid" data-id="${escapeHtml(booking.id)}">Mark Paid</button>
          <button class="button small danger" data-action="reject" data-id="${escapeHtml(booking.id)}">Reject</button>
        </div>
      `;

      adminBookings.appendChild(item);
    });

    adminBookings.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", async () => {
        const action = button.dataset.action;
        const id = button.dataset.id;
        const isReject = action === "reject";

        if (isReject && !confirm("Reject this booking?")) {
          return;
        }

        button.disabled = true;
        button.textContent = isReject ? "Rejecting..." : "Saving...";

        try {
          const response = await fetch(`/api/admin/bookings/${id}/${action}`, {
            method: "PATCH"
          });

          if (!response.ok) {
            alert("Could not update this booking.");
          }
        } catch (error) {
          alert("Network error. Please try again.");
        } finally {
          loadBookings();
        }
      });
    });
  } catch (error) {
    adminBookings.innerHTML = "<p>Unable to load bookings.</p>";
  }
}

checkLogin();