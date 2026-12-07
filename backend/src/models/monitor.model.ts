import { type HydratedDocument, type InferSchemaType, model, models, Schema } from "mongoose";

export const monitorStatuses = ["PENDING", "UP", "DOWN", "PAUSED"] as const;

const monitorSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    url: { type: String, required: true, trim: true, maxlength: 2048 },
    checkIntervalSeconds: { type: Number, required: true, min: 60, max: 86_400, default: 300 },
    timeoutMs: { type: Number, required: true, min: 1_000, max: 30_000, default: 10_000 },
    isPaused: { type: Boolean, required: true, default: false, index: true },
    latestStatus: { type: String, enum: monitorStatuses, required: true, default: "PENDING" },
    latestResponseTimeMs: { type: Number, default: null },
    lastCheckedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    consecutiveFailureCount: { type: Number, required: true, default: 0, min: 0 },
    nextCheckAt: { type: Date, required: true, default: Date.now, index: true },
    checkLeaseUntil: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

monitorSchema.index({ owner: 1, createdAt: -1 });
monitorSchema.index({ isPaused: 1, nextCheckAt: 1, checkLeaseUntil: 1 });

export type MonitorDocument = HydratedDocument<InferSchemaType<typeof monitorSchema>>;
export const Monitor = models.Monitor ?? model("Monitor", monitorSchema);
