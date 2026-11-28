import express from "express";
import { query } from "../db.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const pets = await query(
      "SELECT * FROM pets WHERE available = 1 ORDER BY created_at DESC"
    );
    res.json(pets);
  } catch (error) {
    console.error("Load pets error:", error.message);
    res.status(500).json({ error: "Could not load pets." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(404).json({ error: "Pet not found." });
    }

    const pets = await query(
      "SELECT * FROM pets WHERE id = $1 AND available = 1",
      [id]
    );

    if (!pets.length) {
      return res.status(404).json({ error: "Pet not found." });
    }

    res.json(pets[0]);
  } catch (error) {
    console.error("Load pet error:", error.message);
    res.status(500).json({ error: "Could not load pet." });
  }
});

export default router;