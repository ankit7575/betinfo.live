// server.js

const path = require("path");
const http = require("http");
const express = require("express");
const { Server: IOServer } = require("socket.io");

// Central config loader (loads backend/config/config.env or backend/config.env)
const cfg = require("./config");

// Ensure DB connect uses the same env/config
const connectDatabase = require("./config/database.js");

// Connect to Mongo
connectDatabase();

// Main Express App
const app = require("./app");

// HTTP Server
const server = http.createServer(app);

// Socket.IO Server
const io = new IOServer(server, {
  cors: {
    origin: [
      "http://localhost:3000",
      "http://192.168.1.7:3000",
      "http://192.168.1.4:3000",
      "https://betinfo.live",
      "https://backend.betinfo.live",
      "https://www.betinfo.live",
    ],
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Attach io to app for access in controllers
app.set("io", io);

// Import controllers used by socket handlers
const {
  getUserMatchOddsAndInvestment,
  getBetfairOddsForRunner,
  getScoreboardByEventId,
} = require("./controller/matchController.js");

// ----------------------------
// ✅ Socket.IO Events
// ----------------------------
io.on("connection", (socket) => {
  console.log("🔌 Socket connected:", socket.id);
  socket.emit("welcome", { message: "Welcome to Betinfo Live!" });

  socket.on("join", (roomId) => {
    socket.join(roomId);
    console.log(`✅ Socket ${socket.id} joined room ${roomId}`);
  });

  socket.on("leave", (roomId) => {
    socket.leave(roomId);
    console.log(`🚪 Socket ${socket.id} left room ${roomId}`);
  });

  socket.on("sendMessage", (data) => {
    console.log("📩 Chat:", data);
    io.emit("receiveMessage", data);
  });

  socket.on("requestUserOddsUpdate", async ({ eventId, userId }) => {
    try {
      if (!eventId || !userId) throw new Error("Missing eventId or userId");

      const req = { params: { eventId }, user: { _id: userId }, app };
      const res = {
        status: () => ({
          json: (data) =>
            io.to(userId).emit("userOddsUpdated", { success: true, ...data }),
        }),
      };
      const next = (err) => err && console.error("UserOdds Error:", err.message);

      await getUserMatchOddsAndInvestment(req, res, next);
    } catch (err) {
      console.error("❌ UserOdds Update Error:", extractErrorDetails(err));
      io.to(userId).emit("userOddsUpdated", {
        success: false,
        error: err.message,
      });
    }
  });

  socket.on("requestOddsUpdate", async ({ eventId, userId }) => {
    try {
      if (!eventId) throw new Error("Missing eventId");

      const req = { params: { eventId, userId }, app };
      const res = { status: () => ({ json: () => {} }) };
      const next = (err) => err && console.error("Odds Error:", err.message);

      await getBetfairOddsForRunner(req, res, next);
    } catch (err) {
      console.error("❌ Odds Update Error:", extractErrorDetails(err));
    }
  });

  socket.on("requestScoreboardUpdate", async ({ eventId }) => {
    try {
      if (!eventId) throw new Error("Missing eventId");

      const req = { params: { eventId }, app };
      const res = { status: () => ({ json: () => {} }) };
      const next = (err) => err && console.error("Scoreboard Error:", err.message);

      await getScoreboardByEventId(req, res, next);
    } catch (err) {
      console.error("❌ Scoreboard Update Error:", extractErrorDetails(err));
    }
  });

  socket.on("disconnect", () => {
    console.log("❌ Socket disconnected:", socket.id);
  });
});

// ----------------------------
// ✅ Start Server
// ----------------------------
const PORT = cfg.port || process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});

// ----------------------------
// ✅ Global Error Handlers
// ----------------------------
process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught Exception:", err);
  process.exit(1);
});

process.on("unhandledRejection", (err) => {
  console.error("❌ Unhandled Rejection:", extractErrorDetails(err));
  server.close(() => process.exit(1));
});

process.on("SIGTERM", () => {
  console.log("📴 SIGTERM received. Shutting down...");
  server.close(() => {
    console.log("✅ Server shutdown complete.");
  });
});

// ----------------------------
// ✅ Utility Function
// ----------------------------
function extractErrorDetails(err) {
  if (err?.response) {
    return {
      status: err.response.status,
      data: err.response.data,
      message: err.message,
    };
  }
  return { message: err?.message || String(err) };
}
