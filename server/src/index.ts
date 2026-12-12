import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { errorHandler } from "./middleware/error.js";
import { saasAuthRouter } from "./routes/saasAuth.js";
import { saasTenantsRouter } from "./routes/saasTenants.js";
import { saasTemplatesRouter } from "./routes/saasTemplates.js";
import { mpAuthRouter } from "./routes/mpAuth.js";
import { mpQueueRouter } from "./routes/mpQueue.js";
import { mpMembershipRouter } from "./routes/mpMembership.js";
import { publicRouter } from "./routes/public.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/public", publicRouter);
app.use("/api/saas/auth", saasAuthRouter);
app.use("/api/saas/tenants", saasTenantsRouter);
app.use("/api/saas/templates", saasTemplatesRouter);
app.use("/api/mp/auth", mpAuthRouter);
app.use("/api/mp/queue", mpQueueRouter);
app.use("/api/mp/membership", mpMembershipRouter);

app.use(errorHandler);

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Barbershop API listening on http://localhost:${port}`);
});
