const trackForm = document.getElementById("track-form");
const trackMessage = document.getElementById("track-message");
const bookingResult = document.getElementById("booking-result");

const resultPhoto = document.getElementById("result-photo");
const resultPetName = document.getElementById("result-pet-name");
const resultBreed = document.getElementById("result-breed");
const resultReference = document.getElementById("result-reference");
const resultCustomer = document.getElementById("result-customer");
const resultDeliveryDate = document.getElementById("result-delivery-date");
const resultAmount = document.getElementById("result-amount");
const resultStatus = document.getElementById("result-status");

function formatPrice(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function getStatusMessage(status) {
  if (status === "paid") {
    return "Payment verified. Your booking is confirmed.";
  }

  if (status === "payment_not_found") {
    return "Payment could not be verified. Please contact PetHaven support.";
  }

  return "Payment is pending verification. PetHaven will confirm your Binance payment soon.";
}

trackForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  trackMessage.textContent = "";
  trackMessage.className = "message";

  const bookingId = document.getElementById("booking-reference-input").value.trim();

  if (!bookingId) {
    trackMessage.textContent = "Please enter your Booking Reference number.";
    trackMessage.classList.add("error");
    return;
  }

  try {
    const response = await fetch(`/api/bookings/track/${bookingId}`);
    const booking = await response.json();

    if (!response.ok) {
      bookingResult.classList.add("hidden");
      trackMessage.textContent = booking.error || "Booking not found.";
      trackMessage.classList.add("error");
      return;
    }

    const firstPhoto = booking.photo.split(",")[0];

    resultPhoto.src = `/${firstPhoto}`;
    resultPetName.textContent = booking.pet_name;
    resultBreed.textContent = booking.breed;
    resultReference.textContent = `Booking #${booking.id}`;
    resultCustomer.textContent = booking.customer_name;
    resultDeliveryDate.textContent = booking.delivery_date;
    resultAmount.textContent = formatPrice(booking.amount_cents);
    resultStatus.textContent = booking.payment_status;

    trackMessage.textContent = getStatusMessage(booking.payment_status);
    trackMessage.classList.add(
      booking.payment_status === "paid" ? "success" : "pending"
    );

    bookingResult.classList.remove("hidden");
  } catch (error) {
    bookingResult.classList.add("hidden");
    trackMessage.textContent = "Network error. Please try again.";
    trackMessage.classList.add("error");
  }
});