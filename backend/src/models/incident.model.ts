import { type HydratedDocument, type InferSchemaType, model, models, Schema } from "mongoose";

const incidentSchema = new Schema(
  {
    monitor: { type: Schema.Types.ObjectId, ref: "Monitor", required: true, index: true },
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    startedAt: { type: Date, required: true, default: Date.now, index: true },
    resolvedAt: { type: Date, default: null },
    durationMs: { type: Number, default: null, min: 0 },
    failureCount: { type: Number, required: true, default: 1, min: 1 },
    initialError: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true },
);

incidentSchema.index({ monitor: 1, resolvedAt: 1 });
incidentSchema.index({ owner: 1, startedAt: -1 });

export type IncidentDocument = HydratedDocument<InferSchemaType<typeof incidentSchema>>;
export const Incident = models.Incident ?? model("Incident", incidentSchema);
