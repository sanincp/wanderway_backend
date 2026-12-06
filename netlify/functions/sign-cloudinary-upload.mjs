import { createHash, randomUUID } from "node:crypto";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

function reply(statusCode, payload) {
  return new Response(JSON.stringify(payload), { status: statusCode, headers });
}

export default async function signCloudinaryUpload(request) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405, { error: "Method not allowed." });

  const {
    FIREBASE_API_KEY,
    WANDERWAY_ADMIN_UID,
    CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET
  } = process.env;

  if (!FIREBASE_API_KEY || !WANDERWAY_ADMIN_UID || !CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return reply(503, { error: "Image upload is not configured on the server yet." });
  }

  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) return reply(401, { error: "Please sign in before uploading." });

  try {
    const verification = await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(FIREBASE_API_KEY),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );
    if (!verification.ok) return reply(401, { error: "Your sign-in expired. Sign in again and retry." });

    const account = (await verification.json()).users?.[0];
    if (!account || account.localId !== WANDERWAY_ADMIN_UID || account.disabled) {
      return reply(403, { error: "This account is not allowed to upload images." });
    }

    const tokenPayload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    if (Number(account.validSince || 0) > Number(tokenPayload.auth_time || 0)) {
      return reply(401, { error: "Your sign-in expired. Sign in again and retry." });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "wanderway-site";
    const publicId = randomUUID();
    const allowedFormats = "jpg,png,webp";
    const parameters = { allowed_formats: allowedFormats, folder, public_id: publicId, timestamp: String(timestamp) };
    const toSign = Object.keys(parameters).sort().map((key) => key + "=" + parameters[key]).join("&") + CLOUDINARY_API_SECRET;
    const signature = createHash("sha1").update(toSign).digest("hex");

    return reply(200, {
      cloudName: CLOUDINARY_CLOUD_NAME,
      apiKey: CLOUDINARY_API_KEY,
      timestamp,
      folder,
      publicId,
      allowedFormats,
      signature
    });
  } catch {
    return reply(500, { error: "Could not prepare the image upload. Try again." });
  }
}
