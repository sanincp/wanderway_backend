import { app, configuredAdminUid } from "./firebase-client.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const onGitHubPages = window.location.hostname.endsWith(".github.io");

export function createImageUploadControl(targetName, title, maxFiles) {
  const wrap = document.createElement("section");
  wrap.className = "admin-image-upload full";

  const heading = document.createElement("strong");
  heading.textContent = title;
  const note = document.createElement("p");
  note.className = "admin-image-upload-note";
  note.textContent = "Choose JPG, PNG, or WebP files up to 8 MB each. Uploading replaces the image links above; save the form afterward.";

  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
  picker.multiple = maxFiles > 1;

  const upload = document.createElement("button");
  upload.type = "button";
  upload.className = "admin-button secondary";
  upload.textContent = maxFiles > 1 ? "Upload selected images" : "Upload image";

  const status = document.createElement("p");
  status.className = "admin-image-upload-status";
  status.setAttribute("role", "status");

  const preview = document.createElement("div");
  preview.className = "admin-image-preview";

  if (onGitHubPages) {
    upload.disabled = true;
    status.textContent = "File upload is available from the Netlify admin page after it is deployed. GitHub Pages cannot run the secure upload service.";
  }

  upload.addEventListener("click", async () => {
    const files = Array.from(picker.files || []);
    if (!files.length) {
      status.textContent = "Choose an image first.";
      return;
    }
    if (files.length > maxFiles) {
      status.textContent = "Choose no more than " + maxFiles + " image" + (maxFiles === 1 ? "" : "s") + ".";
      return;
    }
    const invalid = files.find((file) => !allowedTypes.has(file.type) || file.size > MAX_FILE_BYTES);
    if (invalid) {
      status.textContent = !allowedTypes.has(invalid.type)
        ? "Use a JPG, PNG, or WebP image."
        : "Each image must be 8 MB or smaller.";
      return;
    }

    const user = app ? getAuth(app).currentUser : null;
    if (!user || user.uid !== configuredAdminUid) {
      status.textContent = "Sign in with the authorized admin account before uploading.";
      return;
    }

    const target = document.querySelector('[name="' + targetName + '"]');
    if (!target) {
      status.textContent = "The image field could not be found. Close and reopen this editor.";
      return;
    }

    upload.disabled = true;
    picker.disabled = true;
    status.textContent = "Uploading...";
    preview.replaceChildren();

    try {
      const idToken = await user.getIdToken();
      const urls = [];
      for (let index = 0; index < files.length; index += 1) {
        status.textContent = "Uploading image " + (index + 1) + " of " + files.length + "...";
        const signingResponse = await fetch("/.netlify/functions/sign-cloudinary-upload", {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + idToken,
            "Content-Type": "application/json"
          },
          body: "{}"
        });
        const signed = await signingResponse.json().catch(() => ({}));
        if (!signingResponse.ok) {
          throw new Error(signed.error || "The secure image upload service is not configured.");
        }

        const form = new FormData();
        form.append("file", files[index]);
        form.append("api_key", signed.apiKey);
        form.append("timestamp", String(signed.timestamp));
        form.append("folder", signed.folder);
        form.append("public_id", signed.publicId);
        form.append("allowed_formats", signed.allowedFormats);
        form.append("signature", signed.signature);

        const response = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(signed.cloudName) + "/image/upload", {
          method: "POST",
          body: form
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.secure_url) {
          throw new Error(result.error?.message || "The image host could not accept this file.");
        }
        urls.push(result.secure_url);
      }

      target.value = urls.join("\n");
      target.dispatchEvent(new Event("input", { bubbles: true }));
      urls.forEach((url) => {
        const image = document.createElement("img");
        image.src = url;
        image.alt = "";
        image.loading = "lazy";
        preview.append(image);
      });
      status.textContent = "Uploaded " + urls.length + " image" + (urls.length === 1 ? "" : "s") + ". Review the image descriptions, then choose Save changes.";
    } catch (error) {
      status.textContent = error.message || "Upload failed. Try again.";
      console.error("Wanderway image upload failed:", error);
    } finally {
      upload.disabled = false;
      picker.disabled = false;
    }
  });

  wrap.append(heading, note, picker, upload, status, preview);
  return wrap;
}
