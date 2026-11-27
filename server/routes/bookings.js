import express from "express";
import { db } from "../db.js";

const router = express.Router();

router.post("/", (req, res) => {
  const {
    petId,
    customerName,
    email,
    phone,
    address,
    city,
    state,
    zip,
    deliveryDate,
    customerBinanceUid,
    binanceTxId
  } = req.body;

  if (
    !petId ||
    !customerName ||
    !email ||
    !phone ||
    !address ||
    !city ||
    !state ||
    !zip ||
    !deliveryDate ||
    !customerBinanceUid ||
    !binanceTxId
  ) {
    return res.status(400).json({
      error: "All required booking and Binance payment fields must be provided."
    });
  }

  const pet = db.prepare(
    "SELECT * FROM pets WHERE id = ? AND available = 1"
  ).get(petId);

  if (!pet) {
    return res.status(404).json({
      error: "This pet is no longer available."
    });
  }

  const result = db.prepare(`
    INSERT INTO bookings
    (
      pet_id,
      customer_name,
      email,
      phone,
      address,
      city,
      state,
      zip,
      delivery_date,
      payment_method,
      amount_cents,
      payment_status,
      binance_uid,
      customer_binance_uid,
      binance_tx_id
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    pet.id,
    customerName,
    email,
    phone,
    address,
    city,
    state,
    zip,
    deliveryDate,
    "Binance transfer",
    pet.price_cents,
    "pending_verification",
    process.env.BINANCE_UID,
    customerBinanceUid,
    binanceTxId
  );

  res.json({
    ok: true,
    bookingId: result.lastInsertRowid,
    message: "Booking submitted successfully. Save your Booking Reference number and complete the Binance payment."
  });
});

router.get("/track/:id", (req, res) => {
  const booking = db.prepare(`
    SELECT
      b.id,
      b.customer_name,
      b.delivery_date,
      b.amount_cents,
      b.payment_status,
      b.customer_binance_uid,
      b.binance_tx_id,
      p.name AS pet_name,
      p.breed,
      p.photo
    FROM bookings b
    JOIN pets p ON p.id = b.pet_id
    WHERE b.id = ?
  `).get(req.params.id);

  if (!booking) {
    return res.status(404).json({
      error: "No booking was found with that reference number."
    });
  }

  res.json(booking);
});

export default router;