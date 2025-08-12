// backend/app.js
// ✅ App Express lista para Vercel (sin listen, sin cron)
const path = require("path");
const express = require("express");
const cors = require("cors");
const session = require("express-session");
const MongoStore = require("connect-mongo");

const connectDB = require("./config/db");
const User = require("./models/User");
const Sale = require("./models/Sale");

// En Vercel no se usa .env local; variables vienen del panel.
// Aún así, en local puedes cargar .env desde server.js.
connectDB();

const app = express();

// ===== Middlewares base =====
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cors());

// ✅ Sesión persistente con MongoStore (usa MONGO_URI en Vercel)
const sessionStore = MongoStore.create({
  mongoUrl: process.env.MONGO_URI, // Asegúrate de configurar MONGO_URI en Vercel
  collectionName: "sessions",
});

app.use(
  session({
    secret: process.env.SESSION_SECRET || "equipocore123",
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: { maxAge: 1000 * 60 * 60 }, // 1 hora
  })
);

// ✅ Cargar usuario en req/res.locals
app.use(async (req, res, next) => {
  if (req.session && req.session.userId) {
    try {
      const user = await User.findById(req.session.userId);
      if (user) {
        req.user = user;
        res.locals.user = user;
      }
    } catch (error) {
      console.error("❌ Error cargando usuario desde sesión:", error);
    }
  } else {
    res.locals.user = null;
  }
  next();
});

// Locals globales para vistas
app.use(async (req, res, next) => {
  res.locals.currentUrl = req.path || req.originalUrl || "";
  try {
    res.locals.pendingCount = req.user
      ? await Sale.countDocuments({ user: req.user._id, status: "pendiente" })
      : 0;
  } catch {
    res.locals.pendingCount = 0;
  }
  next();
});

// ===== EJS y estáticos =====
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));

// ⚠️ En Vercel el FS es efímero; /uploads solo sirve para servir, no persistir:
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ===== Rutas =====
app.use("/cart", require("./routes/cartRoutes"));
app.use("/products", require("./routes/productRoutes"));
app.use("/auth", require("./routes/authRoutes"));
app.use("/api/sales", require("./routes/saleRoutes"));
app.use("/users", require("./routes/userRoutes"));
app.use("/", require("./routes/configRoutes"));
app.use("/", require("./routes/viewsRoutes"));
app.use("/self-checkout", require("./routes/selfCheckoutRoutes"));

// Salud
app.get("/health", (_req, res) => res.status(200).send("OK"));

module.exports = { app, sessionStore };
