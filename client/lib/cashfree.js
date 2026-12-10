import { load } from "@cashfreepayments/cashfree-js";

const clients = new Map();

export async function launchCashfreeCheckout(paymentSessionId, mode) {
  if (!paymentSessionId || !["sandbox", "production"].includes(mode)) {
    throw new Error("Cashfree checkout details are missing. Please try again.");
  }
  if (!clients.has(mode)) clients.set(mode, load({ mode }));
  let cashfree;
  try {
    cashfree = await clients.get(mode);
  } catch (error) {
    clients.delete(mode);
    throw error;
  }
  if (!cashfree) {
    clients.delete(mode);
    throw new Error("Cashfree checkout could not be loaded. Please try again.");
  }

  const result = await cashfree.checkout({
    paymentSessionId,
    redirectTarget: "_self",
  });
  if (result?.error) {
    throw new Error(result.error.message || "Cashfree checkout could not be started.");
  }
}
