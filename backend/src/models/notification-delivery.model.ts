import { model, models, Schema } from "mongoose";

const notificationDeliverySchema = new Schema(
  {
    incident: { type: Schema.Types.ObjectId, ref: "Incident", required: true, index: true },
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    eventType: { type: String, enum: ["DOWN", "RECOVERY"], required: true },
    provider: { type: String, required: true },
    recipient: { type: String, required: true, lowercase: true },
    status: { type: String, enum: ["PENDING", "SENT", "FAILED", "SKIPPED"], required: true, default: "PENDING" },
    sentAt: { type: Date, default: null },
    providerMessageId: { type: String, default: null },
    errorMessage: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true },
);

notificationDeliverySchema.index({ incident: 1, eventType: 1 }, { unique: true });

export const NotificationDelivery = models.NotificationDelivery ?? model("NotificationDelivery", notificationDeliverySchema);
