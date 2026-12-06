import { firebaseConfigured, app, db, configuredAdminUid } from "./firebase-client.js";
import { getSiteContent, saveSiteContent } from "./content-store.js";
import { createImageUploadControl } from "./image-upload.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const auth = firebaseConfigured ? getAuth(app) : null;
const loginPanel = document.getElementById("loginPanel");
const dashboardPanel = document.getElementById("dashboardPanel");
const loginMessage = document.getElementById("loginMessage");
const dashboardMessage = document.getElementById("dashboardMessage");
const setupNotice = document.getElementById("setupNotice");
const loginSetupNotice = document.getElementById("loginSetupNotice");
const entryList = document.getElementById("entryList");
const contentForm = document.getElementById("contentForm");
let content = { services: [], destinations: [] };
let activeKind = "services";
let editingId = null;

function message(element, text, isError = false) {
  element.textContent = text || "";
  element.classList.toggle("error", isError);
}

function togglePanels(signedIn) {
  loginPanel.hidden = signedIn;
  dashboardPanel.hidden = !signedIn;
}

function safeId(value) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "new-item";
}

function lines(value) {
  return String(value || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function field(name, label, value, options = {}) {
  const wrapper = document.createElement("label");
  wrapper.className = options.full ? "full" : "";
  wrapper.textContent = label;
  let input;
  if (options.multiline) {
    input = document.createElement("textarea");
  } else {
    input = document.createElement("input");
    input.type = "text";
  }
  input.name = name;
  input.value = value || "";
  input.required = Boolean(options.required);
  input.placeholder = options.placeholder || "";
  if (options.readonly) input.readOnly = true;
  wrapper.append(input);
  return wrapper;
}

function showEditor(kind, item = null) {
  activeKind = kind;
  editingId = item?.id || null;
  contentForm.replaceChildren();
  contentForm.hidden = false;
  const grid = document.createElement("div");
  grid.className = "admin-form-grid";
  const add = (...args) => grid.append(field(...args));

  if (kind === "services") {
    add("title", "Service name", item?.title, { required: true });
    add("description", "Short description", item?.description, { multiline: true, required: true, full: true });
    add("image", "Service image URL", item?.image, { required: true, placeholder: "Upload an image below or paste an image URL" });
    grid.append(createImageUploadControl("image", "Choose service image", 1));
    add("imageAlt", "Short image description", item?.imageAlt, { required: true });
  } else {
    const hero = item?.images?.hero || [];
    const supporting = item?.images?.supporting || [];
    add("title", "Destination name", item?.title, { required: true });
    add("overviewHeading", "Main heading", item?.overviewHeading, { required: true, full: true });
    add("overview1", "Description, paragraph 1", item?.overview?.[0], { multiline: true, required: true, full: true });
    add("overview2", "Description, paragraph 2", item?.overview?.[1], { multiline: true, required: true, full: true });
    add("featureHeading", "Highlights heading", item?.featureHeading, { required: true });
    add("features", "Highlights (one per line)", (item?.features || []).join("\n"), { multiline: true, required: true, full: true });
    add("heroImages", "Main image URLs (up to 3, one per line)", hero.map((image) => image.src).join("\n"), { multiline: true, full: true });
    grid.append(createImageUploadControl("heroImages", "Choose main images", 3));
    add("heroAlts", "Main image descriptions (same order, one per line)", hero.map((image) => image.alt).join("\n"), { multiline: true, full: true });
    add("supportImages", "Additional image URLs (up to 2, one per line)", supporting.map((image) => image.src).join("\n"), { multiline: true, full: true });
    grid.append(createImageUploadControl("supportImages", "Choose supporting images", 2));
    add("supportAlts", "Additional image descriptions (same order, one per line)", supporting.map((image) => image.alt).join("\n"), { multiline: true, full: true });
  }

  const actions = document.createElement("div");
  actions.className = "admin-form-actions full";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "admin-button secondary";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", () => { contentForm.hidden = true; editingId = null; });
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "btn btn-primary";
  save.textContent = "Save changes";
  actions.append(cancel, save);
  contentForm.append(grid, actions);
  contentForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderList() {
  const items = content[activeKind] || [];
  document.getElementById("listTitle").textContent = activeKind === "services" ? "Services" : "Destinations";
  document.getElementById("addButton").textContent = activeKind === "services" ? "Add service" : "Add destination";
  entryList.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.textContent = "No " + activeKind + " yet. Use the button above to add the first one.";
    entryList.append(empty);
  }
  items.forEach((item) => {
    const row = document.createElement("article");
    row.className = "admin-entry";
    const main = document.createElement("div");
    main.className = "admin-entry-main";
    const image = document.createElement("img");
    image.src = activeKind === "services" ? item.image || "" : item.images?.hero?.[0]?.src || "";
    image.alt = "";
    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = item.title;
    const subtitle = document.createElement("p");
    subtitle.textContent = activeKind === "services" ? item.description : item.overviewHeading;
    details.append(title, subtitle);
    main.append(image, details);
    const actions = document.createElement("div");
    actions.className = "admin-actions";
    const edit = document.createElement("button");
    edit.type = "button"; edit.className = "edit"; edit.textContent = "Edit";
    edit.addEventListener("click", () => showEditor(activeKind, item));
    const remove = document.createElement("button");
    remove.type = "button"; remove.className = "delete"; remove.textContent = "Remove";
    remove.addEventListener("click", async () => {
      if (!window.confirm('Remove "' + item.title + '" from the website? This cannot be undone from this page.')) return;
      content[activeKind] = items.filter((entry) => entry.id !== item.id);
      await persist();
    });
    actions.append(edit, remove);
    row.append(main, actions);
    entryList.append(row);
  });
}

async function persist() {
  try {
    message(dashboardMessage, "Saving changes…");
    await saveSiteContent(content);
    message(dashboardMessage, "Saved. The public website will show the changes shortly.");
    renderList();
  } catch (error) {
    message(dashboardMessage, error.message || "Could not save changes.", true);
  }
}

contentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(contentForm).entries());
  if (activeKind === "services") {
    const id = editingId || safeId(values.title);
    const duplicate = content.services.some((item) => item.id === id && item.id !== editingId);
    if (duplicate) return message(dashboardMessage, "A service with that name already exists. Choose a different name.", true);
    const entry = { id, title: values.title.trim(), description: values.description.trim(), image: values.image.trim(), imageAlt: values.imageAlt.trim() };
    content.services = editingId ? content.services.map((item) => item.id === editingId ? entry : item) : [...content.services, entry];
  } else {
    const id = editingId || safeId(values.title);
    const duplicate = content.destinations.some((item) => item.id === id && item.id !== editingId);
    if (duplicate) return message(dashboardMessage, "A destination with that name already exists. Choose a different name.", true);
    const heroSources = lines(values.heroImages).slice(0, 3);
    const supportSources = lines(values.supportImages).slice(0, 2);
    const heroAlts = lines(values.heroAlts);
    const supportAlts = lines(values.supportAlts);
    const entry = {
      id,
      title: values.title.trim(),
      overviewHeading: values.overviewHeading.trim(),
      overview: [values.overview1.trim(), values.overview2.trim()],
      featureHeading: values.featureHeading.trim(),
      features: lines(values.features),
      images: {
        hero: heroSources.map((src, index) => ({ src, alt: heroAlts[index] || values.title.trim() + " travel view" })),
        supporting: supportSources.map((src, index) => ({ src, alt: supportAlts[index] || values.title.trim() + " travel experience" }))
      }
    };
    content.destinations = editingId ? content.destinations.map((item) => item.id === editingId ? entry : item) : [...content.destinations, entry];
  }
  contentForm.hidden = true;
  editingId = null;
  await persist();
});

document.querySelectorAll(".admin-tab").forEach((tab) => tab.addEventListener("click", () => {
  activeKind = tab.dataset.kind;
  document.querySelectorAll(".admin-tab").forEach((button) => button.classList.toggle("active", button === tab));
  contentForm.hidden = true;
  message(dashboardMessage, "");
  renderList();
}));

document.getElementById("addButton").addEventListener("click", () => showEditor(activeKind));
document.getElementById("logoutButton").addEventListener("click", () => signOut(auth));

document.getElementById("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!firebaseConfigured) return message(loginMessage, "Admin sign-in is not connected yet. The site owner needs to finish Firebase setup.", true);
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
    message(loginMessage, "");
  } catch (error) {
    const authErrors = {
      "auth/invalid-credential": "Email or password is not recognized by this Firebase project.",
      "auth/wrong-password": "The password does not match this Firebase account.",
      "auth/user-not-found": "This email has no admin account in this Firebase project. Add it under Authentication > Users.",
      "auth/invalid-email": "Enter the email address used for the Firebase admin account.",
      "auth/operation-not-allowed": "Email and password sign-in is disabled. Enable it in Firebase Authentication sign-in providers.",
      "auth/unauthorized-domain": "This website domain is not allowed by Firebase. Add sanincp.github.io under Authentication > Settings > Authorized domains.",
      "auth/too-many-requests": "Firebase temporarily blocked sign-in attempts. Wait a few minutes and try again.",
      "auth/network-request-failed": "Could not reach Firebase. Check your connection and try again."
    };
    message(loginMessage, authErrors[error?.code] || `Sign-in failed (${error?.code || "unknown error"}). Check the Firebase Authentication setup.`, true);
  }
});

if (!firebaseConfigured) {
  setupNotice.hidden = false;
  setupNotice.textContent = "Setup needed: connect a Firebase web app, create the single admin account, then publish the Firestore rules included with this project.";
  togglePanels(false);
} else {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      togglePanels(false);
      return;
    }
    if (!configuredAdminUid || configuredAdminUid.startsWith("REPLACE_") || user.uid !== configuredAdminUid) {
      togglePanels(false);
      message(loginMessage, configuredAdminUid.startsWith("REPLACE_") ? "Firebase sign-in succeeded, but this site is missing the admin UID. Add the account UID to assets/firebase-config.js and firestore.rules." : "Firebase sign-in succeeded, but this account UID is not the one authorized for this site. Check assets/firebase-config.js and firestore.rules.", true);
      await signOut(auth);
      return;
    }
    togglePanels(true);
    try {
      content = await getSiteContent(true);
      const snapshot = await getDoc(doc(db, "siteContent", "public"));
      setupNotice.hidden = snapshot.exists();
      if (!snapshot.exists()) {
        setupNotice.textContent = "Your starter content is ready. Save an edit to publish it to the database.";
        setupNotice.hidden = false;
      }
      renderList();
    } catch (error) {
      message(dashboardMessage, error.message || "Could not load website content.", true);
    }
  });
}