import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Application, NextFunction, Request, Response } from "express";
import globalErrorHandler from "./middlewares/globalErrorHandler";
import notFound from "./middlewares/notFound";
import router from "./routes";
import { logger, logHttpRequests } from "./logger/logger";
import { isReady } from "./config/readiness";

const app: Application = express();
app.use(logHttpRequests);
app.use(compression());
// Mux signs the exact request bytes. Keep a copy for its webhook route before
// the normal JSON parser turns the body into an object.
app.use(express.json({
  verify: (req, _res, buf) => {
    if (String((req as any).originalUrl || "").includes("/mux/webhook")) {
      (req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
    }
  },
}));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);

app.use(
  "/media",
  express.static("public/media", { maxAge: "365d", immutable: true }),
);
app.use(
  "/images",
  express.static("public/images", { maxAge: "365d", immutable: true }),
);
app.use(express.static("public", { maxAge: "1d" }));
app.use(router);

const sendHealth = (_req: Request, res: Response) => {
  const ready = isReady();
  res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "starting",
    service: "p2p-app-backend",
  });
};

app.get("/api/v1/healthz", sendHealth);
app.get("/api/v1", sendHealth);
app.get("/p2p-app-backend", sendHealth);
app.get("/", sendHealth);

app.all("*", notFound);
app.use(globalErrorHandler);
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  logger.error(`Error occurred: ${err.message}`, { stack: err.stack });
  next(err);
});

export default app;