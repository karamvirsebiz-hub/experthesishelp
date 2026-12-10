const PDF_MIME_TYPE = "application/pdf";
const DOCX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function hasPdfAndDocx(files) {
  if (!Array.isArray(files) || files.length !== 2) return false;
  const mimeTypes = files.map((file) => file.mimeType || file.mimetype);
  return mimeTypes.filter((mimeType) => mimeType === PDF_MIME_TYPE).length === 1 &&
    mimeTypes.filter((mimeType) => mimeType === DOCX_MIME_TYPE).length === 1;
}

function canReleaseDeliverables(order) {
  return order.status === "delivered" && order.payment?.status === "paid";
}

module.exports = { hasPdfAndDocx, canReleaseDeliverables };
