import express from "express";
import { db } from "../db.js";

const router = express.Router();

router.get("/", (req, res) => {
  const pets = db.prepare(
    "SELECT * FROM pets WHERE available = 1 ORDER BY created_at DESC"
  ).all();

  res.json(pets);
});

router.get("/:id", (req, res) => {
  const pet = db.prepare(
    "SELECT * FROM pets WHERE id = ? AND available = 1"
  ).get(req.params.id);

  if (!pet) {
    return res.status(404).json({
      error: "Pet not found."
    });
  }

  res.json(pet);
});

export default router;