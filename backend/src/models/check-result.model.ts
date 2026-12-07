import { type HydratedDocument, type InferSchemaType, model, models, Schema } from "mongoose";

const checkResultSchema = new Schema(
  {
    monitor: { type: Schema.Types.ObjectId, ref: "Monitor", required: true, index: true },
    checkedAt: { type: Date, required: true, default: Date.now, index: true },
    status: { type: String, enum: ["UP", "DOWN"], required: true },
    statusCode: { type: Number, default: null },
    responseTimeMs: { type: Number, default: null },
    errorCode: { type: String, default: null },
    errorMessage: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: false },
);

checkResultSchema.index({ monitor: 1, checkedAt: -1 });

export type CheckResultDocument = HydratedDocument<InferSchemaType<typeof checkResultSchema>>;
export const CheckResult = models.CheckResult ?? model("CheckResult", checkResultSchema);
