import { firebaseConfigured, db } from "./firebase-client.js";

let contentPromise;

async function readDefaults() {
  const response = await fetch(new URL("../site-content.json", import.meta.url), { cache: "no-cache" });
  if (!response.ok) throw new Error("The starter site content could not be loaded.");
  return response.json();
}

export function getSiteContent(forceRefresh = false) {
  if (forceRefresh) contentPromise = null;
  if (!contentPromise) {
    contentPromise = (async () => {
      const defaults = await readDefaults();
      if (!firebaseConfigured) return defaults;
      try {
        const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js");
        const snapshot = await getDoc(doc(db, "siteContent", "public"));
        return snapshot.exists() ? normalizeContent(snapshot.data(), defaults) : defaults;
      } catch (error) {
        console.warn("Using the saved local site content because Firebase could not be reached.", error);
        return defaults;
      }
    })();
  }
  return contentPromise;
}

function normalizeContent(value, defaults) {
  return {
    services: Array.isArray(value.services) ? value.services : defaults.services,
    destinations: Array.isArray(value.destinations) ? value.destinations : defaults.destinations
  };
}

export async function saveSiteContent(content) {
  if (!firebaseConfigured) throw new Error("The admin backend is not connected yet. Firebase project settings are required.");
  const { doc, setDoc, serverTimestamp } = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js");
  await setDoc(doc(db, "siteContent", "public"), {
    services: content.services,
    destinations: content.destinations,
    updatedAt: serverTimestamp()
  });
  contentPromise = Promise.resolve(content);
}