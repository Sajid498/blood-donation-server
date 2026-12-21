
import type { Server } from "node:http";

import mongoose from "mongoose";

import app from "./app";
import { connectDB } from "./config/db";
import { env } from "./config/env";

let server: Server | undefined;
let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.log(`${signal} received. Starting graceful shutdown...`);

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }

    await mongoose.disconnect();

    console.log("Server and MongoDB connection closed.");
  } catch (error) {
    console.error("Error during server shutdown:", error);
    process.exitCode = 1;
  }
}

async function start(): Promise<void> {
  await connectDB();

  server = app.listen(env.port, () => {
    console.log(`Lifeline API listening on port ${env.port}`);
    console.log(`Environment: ${env.nodeEnv}`);
  });

  server.on("error", (error) => {
    console.error("HTTP server error:", error);
    process.exitCode = 1;
  });
}

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

start().catch((error: unknown) => {
  console.error("Server startup failed:", error);
  process.exit(1);
});
