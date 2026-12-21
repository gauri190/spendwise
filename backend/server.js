const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing. Add it to your .env file.");
  process.exit(1);
}

const app = express();

app.use(cors());
app.use(express.json());

mongoose
  .connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/spendwise")
  .then(() => console.log("MongoDB connected successfully"))
  .catch((err) => console.log("MongoDB connection error:", err.message));

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  resetTokenHash: { type: String, select: false },
  resetTokenExpires: { type: Date, select: false }
});
const User = mongoose.model("User", userSchema);

const expenseSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  amount: { type: Number, required: true, min: [0.01, "Amount must be greater than 0"] },
  category: { type: String, default: "Other" },
  date: { type: Date, default: Date.now },
  description: { type: String, default: "" }
});
const Expense = mongoose.model("Expense", expenseSchema);

app.get("/", (req, res) => {
  res.send("SpendWise API is running!");
});

const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const auth = (req, res, next) => {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Please log in" });
  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET).id;
    next();
  } catch {
    res.status(401).json({ message: "Session expired. Please log in again." });
  }
};

/* ---------- Auth ---------- */
app.post("/api/auth/signup", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!name || !email || !password)
      return res.status(400).json({ message: "Name, email and password are required" });
    if (!/^\S+@\S+\.\S+$/.test(email))
      return res.status(400).json({ message: "Enter a valid email address" });
    if (password.length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    if (await User.findOne({ email }))
      return res.status(409).json({ message: "This email is already registered" });

    const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: sign(user), user: { name: user.name, email: user.email } });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: "Invalid email or password" });
    res.json({ token: sign(user), user: { name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ---------- Forgot / reset password ---------- */
async function sendResetEmail(to, link) {
  if (!process.env.SMTP_HOST) {
    console.log(`Password reset link for ${to}: ${link}`);
    return;
  }
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_PORT === "465",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: "Reset your SpendWise password",
    text: `Use this link to reset your password (valid for 1 hour):\n${link}\n\nIf you didn't request this, ignore this email.`
  });
}

app.post("/api/auth/forgot-password", async (req, res) => {
  const generic = { message: "If an account exists for that email, a reset link has been sent." };
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email))
      return res.status(400).json({ message: "Enter a valid email address" });

    const user = await User.findOne({ email });
    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      await User.updateOne(
        { _id: user._id },
        {
          resetTokenHash: crypto.createHash("sha256").update(token).digest("hex"),
          resetTokenExpires: new Date(Date.now() + 60 * 60 * 1000)
        }
      );
      const link = `${process.env.APP_URL || "http://localhost:5173"}/?reset=${token}`;
      await sendResetEmail(email, link);
      if (process.env.EXPOSE_RESET_LINK === "true") return res.json({ ...generic, devResetLink: link });
    }
    res.json(generic);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not send the reset email. Try again later." });
  }
});

app.post("/api/auth/reset-password", async (req, res) => {
  try {
    const token = String(req.body.token || "");
    const password = String(req.body.password || "");
    if (password.length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });

    const hash = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({ resetTokenHash: hash, resetTokenExpires: { $gt: new Date() } });
    if (!user)
      return res.status(400).json({ message: "This reset link is invalid or has expired. Request a new one." });

    await User.updateOne(
      { _id: user._id },
      {
        $set: { password: await bcrypt.hash(password, 10) },
        $unset: { resetTokenHash: "", resetTokenExpires: "" }
      }
    );
    res.json({ message: "Password updated. You can log in now." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ---------- Expenses ---------- */
app.get("/api/expenses", auth, async (req, res) => {
  try {
    res.json(await Expense.find({ user: req.userId }).sort({ date: -1 }));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post("/api/expenses", auth, async (req, res) => {
  try {
    const { title, amount, category, date, description } = req.body;
    const expense = await Expense.create({ title, amount, category, date, description, user: req.userId });
    res.status(201).json(expense);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put("/api/expenses/:id", auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: "Invalid expense id" });

    const { title, amount, category, date, description } = req.body;
    const expense = await Expense.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { title, amount, category, date, description },
      { new: true, runValidators: true }
    );
    if (!expense) return res.status(404).json({ message: "Expense not found" });
    res.json(expense);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.delete("/api/expenses/:id", auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: "Invalid expense id" });
    const expense = await Expense.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!expense) return res.status(404).json({ message: "Expense not found" });
    res.json({ message: "Expense deleted successfully" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`SpendWise backend running on port ${PORT}`);
});