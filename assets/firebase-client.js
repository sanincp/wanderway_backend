import { firebaseConfig, adminUid } from "./firebase-config.js";

export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId &&
  firebaseConfig.apiKey !== "REPLACE_WITH_FIREBASE_WEB_API_KEY" &&
  firebaseConfig.projectId !== "REPLACE_WITH_PROJECT_ID" &&
  firebaseConfig.appId !== "REPLACE_WITH_FIREBASE_APP_ID"
);

export let app = null;
export let db = null;
export const configuredAdminUid = adminUid;

if (firebaseConfigured) {
  const [{ initializeApp }, { getFirestore }] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js")
  ]);
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
}