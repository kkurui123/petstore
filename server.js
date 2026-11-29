import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import cookieParser from "cookie-parser";
import session from "express-session";
import dotenv from "dotenv";
import petsRouter from "./server/routes/pets.js";
import bookingsRouter from "./server/routes/bookings.js";
import adminRouter from "./server/routes/admin.js";
import { initDb } from "./server/db.js";


dotenv.config();


const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));


app.set("trust proxy", 1);


initDb();


app.use(express.json());
app.use(cookieParser());


app.get("/api/payment-info", (req, res) => {
  res.json({
    btcAddress: process.env.BTC_ADDRESS || ""
  });
});


app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      maxAge: 24 * 60 * 60 * 1000
    }
  })
);


app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use(express.static(path.join(__dirname, "public")));


app.use("/api/pets", petsRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/admin", adminRouter);


app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});


app.get("/track", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "track.html"));
});


app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});


const port = process.env.PORT || 3000;


app.listen(port, () => {
  console.log(`PetHaven running: http://localhost:${port}`);
});