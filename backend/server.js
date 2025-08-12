// backend/server.js
// ✅ Solo para correr en tu PC (desarrollo/producción tradicional)
require("dotenv").config({ path: __dirname + "/.env" });

const { app, sessionStore } = require("./app");
const User = require("./models/User");
const Sale = require("./models/Sale");
const cron = require("node-cron");

const PORT = process.env.PORT || 5000;

// ✅ CRON cada 12 horas: Corte de caja + cerrar sesiones (NO corre en Vercel)
cron.schedule("0 0,12 * * *", async () => {
  try {
    console.log("⏰ Ejecutando corte de caja automático...");

    const users = await User.find();
    const now = new Date();
    const start = new Date(now);
    start.setHours(now.getHours() - 12);

    for (const user of users) {
      const ventas = await Sale.find({
        user: user._id,
        date: { $gte: start, $lte: now },
      });

      if (ventas.length > 0) {
        console.log(`📊 Corte automático para ${user.name}: ${ventas.length} ventas.`);
        // Aquí podrías guardar un resumen o enviar correo, etc.
      }
    }

    // ✅ Cierre de sesiones automáticamente
    sessionStore.all((err, sessions) => {
      if (err) return console.error("❌ Error al obtener sesiones:", err);

      for (let sid in sessions) {
        sessionStore.destroy(sid, (err) => {
          if (err) console.error(`❌ Error al destruir sesión ${sid}:`, err);
          else console.log(`🔒 Sesión cerrada automáticamente: ${sid}`);
        });
      }
    });

    console.log("✅ Corte automático finalizado.");
  } catch (err) {
    console.error("❌ Error en corte de caja automático:", err);
  }
});

app.listen(PORT, () => console.log(`🔥 Servidor corriendo en http://localhost:${PORT}`));

