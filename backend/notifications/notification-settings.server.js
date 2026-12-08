function preferences(db) {
  return db.collection("notificationSettings");
}
export async function accountEmailEnabled(db, ownerId) {
  return (await preferences(db).findOne({ _id: ownerId }))?.emailEnabled ?? true;
}
export async function saveAccountEmailPreference(db, ownerId, emailEnabled) {
  await preferences(db).updateOne({ _id: ownerId }, { $set: { emailEnabled } }, { upsert: true });
}
