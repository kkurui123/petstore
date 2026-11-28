import express from "express";
import { query } from "../db.js";

const router = express.Router();

router.post("/", async (req, res) => {
  try {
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

    const id = Number(petId);

    if (!Number.isInteger(id)) {
      return res.status(404).json({ error: "This pet is no longer available." });
    }

    const pets = await query(
      "SELECT * FROM pets WHERE id = $1 AND available = 1",
      [id]
    );

    if (!pets.length) {
      return res.status(404).json({
        error: "This pet is no longer available."
      });
    }

    const pet = pets[0];

    const rows = await query(
      `INSERT INTO bookings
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
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       RETURNING id`,
      [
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
        process.env.BINANCE_UID || "",
        customerBinanceUid,
        binanceTxId
      ]
    );

    res.json({
      ok: true,
      bookingId: rows[0].id,
      message:
        "Booking submitted successfully. Save your Booking Reference number and complete the Binance payment."
    });
  } catch (error) {
    console.error("Create booking error:", error.message);
    res.status(500).json({ error: "Could not submit booking." });
  }
});

router.get("/track/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(404).json({
        error: "No booking was found with that reference number."
      });
    }

    const rows = await query(
      `SELECT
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
       WHERE b.id = $1`,
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({
        error: "No booking was found with that reference number."
      });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error("Track booking error:", error.message);
    res.status(500).json({ error: "Could not load booking." });
  }
});

export default router;