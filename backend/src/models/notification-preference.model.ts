import { type HydratedDocument, type InferSchemaType, model, models, Schema } from "mongoose";

const notificationPreferenceSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    emailAlertsEnabled: { type: Boolean, required: true, default: false },
    downtimeAlertsEnabled: { type: Boolean, required: true, default: true },
    recoveryAlertsEnabled: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
);

export type NotificationPreferenceDocument = HydratedDocument<InferSchemaType<typeof notificationPreferenceSchema>>;
export const NotificationPreference = models.NotificationPreference ?? model("NotificationPreference", notificationPreferenceSchema);
