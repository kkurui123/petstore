import express from "express";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { query } from "../db.js";


const router = express.Router();


// Ensure the payment-proof column exists in Neon Postgres.
await query(`
  ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS payment_proof_url TEXT
`);


const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, callback) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];


    if (allowed.includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new Error("Only JPG, PNG, or WebP payment proof images are allowed."));
    }
  }
});


function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "pethaven/payment-proofs",
        resource_type: "image"
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }


        resolve(result.secure_url);
      }
    );


    stream.end(file.buffer);
  });
}


router.post("/", upload.single("paymentProof"), async (req, res) => {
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
      deliveryDate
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
      !deliveryDate
    ) {
      return res.status(400).json({
        error: "All required booking fields must be provided."
      });
    }


    if (!req.file) {
      return res.status(400).json({
        error: "Please upload a photo of your Bitcoin payment proof."
      });
    }


    const id = Number(petId);


    if (!Number.isInteger(id)) {
      return res.status(404).json({
        error: "This pet is no longer available."
      });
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


    const paymentProofUrl = await uploadToCloudinary(req.file);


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
          payment_proof_url
        )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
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
        "Bitcoin",
        pet.price_cents,
        "pending_verification",
        paymentProofUrl
      ]
    );


    res.json({
      ok: true,
      bookingId: rows[0].id,
      message:
        "Booking submitted successfully. Save your Booking Reference number. PetHaven will verify your Bitcoin payment."
    });
  } catch (error) {
    console.error("Create booking error:", error.message);
    res.status(500).json({
      error: error.message || "Could not submit booking."
    });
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
         b.payment_proof_url,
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