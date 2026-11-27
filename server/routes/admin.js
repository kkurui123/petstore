import express from "express";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../db.js";
import { requireAdmin } from "../middleware/auth.js";

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const upload = multer({
  dest: path.join(__dirname, "../../uploads/pets"),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10
  },
  fileFilter: (req, file, callback) => {
    callback(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype));
  }
});

function adminTableHasUsername() {
  const columns = db.prepare("PRAGMA table_info(admins)").all();
  return columns.some((column) => column.name === "username");
}

router.post("/login", (req, res) => {
  const { email, password } = req.body;
  const loginValue = email ? String(email).trim() : "";

  if (!loginValue || !password) {
    return res.status(400).json({
      error: "Email or username and password are required."
    });
  }

  let admin;

  if (adminTableHasUsername()) {
    admin = db.prepare(
      "SELECT * FROM admins WHERE email = ? OR username = ?"
    ).get(loginValue, loginValue);
  } else {
    admin = db.prepare(
      "SELECT * FROM admins WHERE email = ?"
    ).get(loginValue);
  }

  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
    return res.status(401).json({
      error: "Invalid email or password."
    });
  }

  req.session.adminId = admin.id;

  res.json({
    ok: true
  });
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

router.get("/pets", requireAdmin, (req, res) => {
  const pets = db.prepare(
    "SELECT * FROM pets ORDER BY created_at DESC"
  ).all();

  res.json(pets);
});

router.post("/pets", requireAdmin, upload.array("photos", 10), (req, res) => {
  const {
    name,
    type,
    breed,
    age,
    training,
    price,
    description
  } = req.body;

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

  const priceCents = Math.round(Number(price) * 100);
  const photos = req.files.map((file) => `uploads/pets/${file.filename}`);
  const photo = photos.join(",");

  const result = db.prepare(`
    INSERT INTO pets
    (name, type, breed, age, training, price_cents, description, photo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, type, breed, age, training, priceCents, description, photo);

  res.json({
    ok: true,
    id: result.lastInsertRowid
  });
});

router.delete("/pets/:id", requireAdmin, (req, res) => {
  db.prepare(
    "UPDATE pets SET available = 0 WHERE id = ?"
  ).run(req.params.id);

  res.json({
    ok: true
  });
});

router.get("/bookings", requireAdmin, (req, res) => {
  const bookings = db.prepare(`
    SELECT
      b.*,
      p.name AS pet_name,
      p.breed,
      p.photo
    FROM bookings b
    JOIN pets p ON p.id = b.pet_id
    ORDER BY b.created_at DESC
  `).all();

  res.json(bookings);
});

router.patch("/bookings/:id/paid", requireAdmin, (req, res) => {
  db.prepare(`
    UPDATE bookings
    SET payment_status = 'paid'
    WHERE id = ?
  `).run(req.params.id);

  res.json({
    ok: true
  });
});

router.patch("/bookings/:id/reject", requireAdmin, (req, res) => {
  db.prepare(`
    UPDATE bookings
    SET payment_status = 'payment_not_found'
    WHERE id = ?
  `).run(req.params.id);

  res.json({
    ok: true
  });
});

export default router;