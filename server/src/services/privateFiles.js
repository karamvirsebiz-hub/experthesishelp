const crypto = require("crypto");
const { v2: cloudinary } = require("cloudinary");

function getCloudinary() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    const error = new Error("File storage is not configured");
    error.status = 503;
    throw error;
  }
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}

function uploadPrivateFile(file, folder) {
  const client = getCloudinary();
  const extension = file.originalname.split(".").pop().toLowerCase();
  const publicId = `${crypto.randomBytes(20).toString("hex")}.${extension}`;
  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      { folder, public_id: publicId, resource_type: "raw", type: "private", overwrite: false },
      (error, result) => {
        if (error) return reject(error);
        resolve({
          publicId: result.public_id,
          resourceType: result.resource_type,
          format: result.format || "",
          name: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
        });
      }
    );
    stream.end(file.buffer);
  });
}

function getPrivateDownloadUrl(file) {
  const client = getCloudinary();
  return client.utils.private_download_url(file.publicId, null, {
    resource_type: file.resourceType || "raw",
    type: "private",
    expires_at: Math.floor(Date.now() / 1000) + 300,
  });
}

async function uploadPrivateBuffer(buffer, name, mimeType, folder) {
  const client = getCloudinary();
  const extension = name.includes(".") ? name.split(".").pop().toLowerCase() : "bin";
  const publicId = `${crypto.randomBytes(20).toString("hex")}.${extension}`;
  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      { folder, public_id: publicId, resource_type: "raw", type: "private", overwrite: false },
      (error, result) => {
        if (error) return reject(error);
        resolve({
          publicId: result.public_id,
          resourceType: result.resource_type,
          format: result.format || extension,
          name,
          mimeType,
          size: buffer.length,
          uploadedAt: new Date(),
        });
      }
    );
    stream.end(buffer);
  });
}

async function removePrivateFile(file) {
  const client = getCloudinary();
  await client.uploader.destroy(file.publicId, { resource_type: "raw", type: "private" });
}

module.exports = { uploadPrivateFile, uploadPrivateBuffer, getPrivateDownloadUrl, removePrivateFile };
