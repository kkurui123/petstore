const petsGrid = document.getElementById("pets-grid");
const bookingForm = document.getElementById("booking-form");
const bookingMessage = document.getElementById("booking-message");
const bookingSuccess = document.getElementById("booking-success");
const bookingReference = document.getElementById("booking-reference");
const petIdInput = document.getElementById("pet-id");
const petNameInput = document.getElementById("pet-name");

let pets = [];

function formatPrice(cents) {
  return `$${(Number(cents) / 100).toFixed(2)}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPhotos(photo) {
  return String(photo || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function photoUrl(photo) {
  if (/^https?:\/\//i.test(photo)) {
    return photo;
  }

  return `/${photo.replace(/^\/+/, "")}`;
}

function createGallery(pet) {
  const photos = getPhotos(pet.photo);
  const gallery = document.createElement("div");
  gallery.className = "pet-gallery";

  if (photos.length === 0) {
    return gallery;
  }

  const mainImage = document.createElement("img");
  mainImage.src = photoUrl(photos[0]);
  mainImage.alt = pet.name;
  mainImage.className = "pet-main-photo";

  mainImage.addEventListener("click", () => {
    openPhotoViewer(photos, 0, pet.name);
  });

  gallery.appendChild(mainImage);

  if (photos.length > 1) {
    const thumbnails = document.createElement("div");
    thumbnails.className = "pet-thumbnails";

    photos.forEach((photo, index) => {
      const thumbnail = document.createElement("img");
      thumbnail.src = photoUrl(photo);
      thumbnail.alt = `${pet.name} photo ${index + 1}`;
      thumbnail.className = "pet-thumbnail";

      thumbnail.addEventListener("click", () => {
        mainImage.src = photoUrl(photo);
        openPhotoViewer(photos, index, pet.name);
      });

      thumbnails.appendChild(thumbnail);
    });

    gallery.appendChild(thumbnails);
  }

  return gallery;
}

function openPhotoViewer(photos, startIndex, petName) {
  const viewer = document.createElement("div");
  viewer.className = "photo-viewer";

  const image = document.createElement("img");
  image.src = photoUrl(photos[startIndex]);
  image.alt = petName;

  const closeButton = document.createElement("button");
  closeButton.className = "viewer-close";
  closeButton.textContent = "×";

  const prevButton = document.createElement("button");
  prevButton.className = "viewer-arrow left";
  prevButton.textContent = "‹";

  const nextButton = document.createElement("button");
  nextButton.className = "viewer-arrow right";
  nextButton.textContent = "›";

  let currentIndex = startIndex;

  function updateImage() {
    image.src = photoUrl(photos[currentIndex]);
  }

  prevButton.addEventListener("click", () => {
    currentIndex = (currentIndex - 1 + photos.length) % photos.length;
    updateImage();
  });

  nextButton.addEventListener("click", () => {
    currentIndex = (currentIndex + 1) % photos.length;
    updateImage();
  });

  closeButton.addEventListener("click", () => {
    viewer.remove();
  });

  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) {
      viewer.remove();
    }
  });

  viewer.appendChild(closeButton);
  viewer.appendChild(prevButton);
  viewer.appendChild(image);
  viewer.appendChild(nextButton);

  document.body.appendChild(viewer);
}

async function loadPets() {
  try {
    const response = await fetch("/api/pets");
    pets = await response.json();

    petsGrid.innerHTML = "";

    if (!Array.isArray(pets) || pets.length === 0) {
      petsGrid.innerHTML = "<p>No pets are currently available.</p>";
      return;
    }

    pets.forEach((pet, index) => {
      const photos = getPhotos(pet.photo);

      const card = document.createElement("article");
      card.className = "pet-card";
      card.style.animationDelay = `${index * 0.08}s`;

      const info = document.createElement("div");
      info.className = "pet-info";

      info.innerHTML = `
        <h3>${escapeHtml(pet.name)}</h3>
        <p class="pet-type">${escapeHtml(pet.type)} • ${escapeHtml(pet.breed)}</p>
        <p class="pet-details">Age: ${escapeHtml(pet.age)} • Training: ${escapeHtml(pet.training)}</p>
        <p class="pet-details">${photos.length} photo${photos.length === 1 ? "" : "s"} available</p>
        <p class="pet-description">${escapeHtml(pet.description)}</p>
        <p class="price">${formatPrice(pet.price_cents)}</p>
        <button class="button" data-id="${Number(pet.id)}">Book This Pet</button>
      `;

      card.appendChild(createGallery(pet));
      card.appendChild(info);

      petsGrid.appendChild(card);
    });

    petsGrid.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", () => {
        const pet = pets.find((item) => item.id === Number(button.dataset.id));

        if (!pet) return;

        petIdInput.value = pet.id;
        petNameInput.value = `${pet.name} — ${pet.breed}`;

        bookingForm.scrollIntoView({
          behavior: "smooth"
        });
      });
    });
  } catch (error) {
    petsGrid.innerHTML = "<p>Unable to load pets. Please try again later.</p>";
  }
}

bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  bookingMessage.textContent = "";
  bookingMessage.className = "message";

  const proofInput = document.getElementById("payment-proof");

  if (!proofInput.files || proofInput.files.length === 0) {
    bookingMessage.textContent = "Please upload your Bitcoin payment proof.";
    bookingMessage.classList.add("error");
    return;
  }

  const formData = new FormData(bookingForm);

  const submitButton = bookingForm.querySelector("button[type=submit]");
  submitButton.disabled = true;
  submitButton.textContent = "Submitting booking...";

  try {
    const response = await fetch("/api/bookings", {
      method: "POST",
      body: formData
    });

    const result = await response.json();

    if (!response.ok) {
      bookingMessage.textContent = result.error || "Booking failed.";
      bookingMessage.classList.add("error");
      return;
    }

    bookingMessage.textContent = result.message || "Booking submitted successfully.";
    bookingMessage.classList.add("success");

    bookingReference.textContent = `Booking #${result.bookingId}`;
    bookingSuccess.classList.remove("hidden");

    bookingForm.reset();
    petIdInput.value = "";
    petNameInput.value = "";

    bookingSuccess.scrollIntoView({
      behavior: "smooth"
    });
  } catch (error) {
    bookingMessage.textContent = "Network error. Please try again.";
    bookingMessage.classList.add("error");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Submit Booking";
  }
});

loadPets();