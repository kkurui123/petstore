import express from "express";
import bcrypt from "bcryptjs";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { query } from "../db.js";
import { requireAdmin } from "../middleware/auth.js";


const router = express.Router();


const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10
  },
  fileFilter: (req, file, callback) => {
    callback(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype));
  }
});


function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "pethaven/pets", resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}


router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const loginValue = email ? String(email).trim() : "";


    if (!loginValue || !password) {
      return res.status(400).json({
        error: "Email or username and password are required."
      });
    }


    const admins = await query("SELECT * FROM admins WHERE email = $1", [
      loginValue
    ]);
    const admin = admins[0];


    if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
      return res.status(401).json({
        error: "Invalid email or password."
      });
    }


    req.session.adminId = admin.id;


    res.json({ ok: true });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500).json({ error: "Login failed." });
  }
});


router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});


router.get("/pets", requireAdmin, async (req, res) => {
  try {
    const pets = await query("SELECT * FROM pets ORDER BY created_at DESC");
    res.json(pets);
  } catch (error) {
    console.error("Admin load pets error:", error.message);
    res.status(500).json({ error: "Could not load pets." });
  }
});


router.post(
  "/pets",
  requireAdmin,
  upload.array("photos", 10),
  async (req, res) => {
    try {
      const { name, type, breed, age, training, price, description } = req.body;


      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          error: "At least one pet photo is required."
        });
      }


      if (!name || !type || !breed || !age || !training || !price || !description) {
        return res.status(400).json({
          error: "All pet fields are required."
        });
      }


      if (!process.env.CLOUDINARY_URL) {
        return res.status(500).json({
          error: "Photo storage is not configured."
        });
      }


      const priceCents = Math.round(Number(price) * 100);


      if (!Number.isFinite(priceCents) || priceCents < 0) {
        return res.status(400).json({ error: "Price is not valid." });
      }


      const uploads = await Promise.all(
        req.files.map((file) => uploadToCloudinary(file.buffer))
      );
      const photo = uploads.map((item) => item.secure_url).join(",");


      const rows = await query(
        `INSERT INTO pets
          (name, type, breed, age, training, price_cents, description, photo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [name, type, breed, age, training, priceCents, description, photo]
      );


      res.json({ ok: true, id: rows[0].id });
    } catch (error) {
      console.error("Add pet error:", error.message);
      res.status(500).json({ error: "Could not add pet." });
    }
  }
);


router.delete("/pets/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);


    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "Invalid pet ID." });
    }


    await query("UPDATE pets SET available = 0 WHERE id = $1", [id]);


    res.json({ ok: true });
  } catch (error) {
    console.error("Delete pet error:", error.message);
    res.status(500).json({ error: "Could not remove pet." });
  }
});


router.get("/bookings", requireAdmin, async (req, res) => {
  try {
    const bookings = await query(`
      SELECT
        b.*,
        p.name AS pet_name,
        p.breed,
        p.photo
      FROM bookings b
      JOIN pets p ON p.id = b.pet_id
      ORDER BY b.created_at DESC
    `);


    res.json(bookings);
  } catch (error) {
    console.error("Admin load bookings error:", error.message);
    res.status(500).json({ error: "Could not load bookings." });
  }
});


router.patch("/bookings/:id/paid", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);


    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "Invalid booking ID." });
    }


    await query(
      "UPDATE bookings SET payment_status = 'paid' WHERE id = $1",
      [id]
    );


    res.json({ ok: true });
  } catch (error) {
    console.error("Mark paid error:", error.message);
    res.status(500).json({ error: "Could not update booking." });
  }
});


router.patch("/bookings/:id/reject", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);


    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "Invalid booking ID." });
    }


    await query(
      "UPDATE bookings SET payment_status = 'payment_not_found' WHERE id = $1",
      [id]
    );


    res.json({ ok: true });
  } catch (error) {
    console.error("Reject booking error:", error.message);
    res.status(500).json({ error: "Could not update booking." });
  }
});


export default router;