import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import app from "./app";
import { logger } from "./lib/logger";

console.log('PORT:', process.env.PORT);
console.log('FIREBASE_PROJECT_ID:', process.env.FIREBASE_PROJECT_ID);
console.log('FIREBASE_PRIVATE_KEY_B64 exists?', !!process.env.FIREBASE_PRIVATE_KEY_B64);
const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = process.env.PORT;
if (!port) {
  console.error('❌ PORT environment variable is required');
  process.exit(1);
}



const httpServer = createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
  path: "/api/socket.io",
});

// Make io available to Express routes via app.get("io")
app.set("io", io);

io.on("connection", (socket) => {
  logger.info({ socketId: socket.id }, "Client connected via WebSocket");

  socket.on("disconnect", () => {
    logger.info({ socketId: socket.id }, "Client disconnected");
  });

  // WebRTC signaling for peer-to-peer streams
  socket.on("stream:offer", (data: { streamId: string; offer: unknown }) => {
    socket.to(`stream:${data.streamId}`).emit("stream:offer", data);
  });

  socket.on("stream:answer", (data: { streamId: string; answer: unknown }) => {
    socket.to(`stream:${data.streamId}`).emit("stream:answer", data);
  });

  socket.on("stream:ice-candidate", (data: { streamId: string; candidate: unknown }) => {
    socket.to(`stream:${data.streamId}`).emit("stream:ice-candidate", data);
  });

  socket.on("stream:join", (streamId: string) => {
    socket.join(`stream:${streamId}`);
    logger.info({ socketId: socket.id, streamId }, "Client joined stream room");
  });

  socket.on("stream:leave", (streamId: string) => {
    socket.leave(`stream:${streamId}`);
  });
});

httpServer.listen(port, (err?: Error) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }
  logger.info({ port }, "Server listening");
});
