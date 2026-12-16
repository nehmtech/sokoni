// PAYPAL: shows the yellow PayPal button for one of OUR orders.
//
// How it works:
//   1. load PayPal's script (https://www.paypal.com/sdk/js) with our public client id
//   2. button clicked  -> createOrder -> our backend creates a PayPal order
//   3. popup approved  -> onApprove   -> our backend captures (takes) the money
import { useEffect, useRef, useState } from "react";
import { capturePayPalOrder, createPayPalOrder, getPayPalConfig } from "../api";

// Load PayPal's script only once, even if this component shows up again.
let scriptPromise = null;
function loadPayPalScript() {
  if (!scriptPromise) {
    scriptPromise = getPayPalConfig().then(
      ({ client_id }) =>
        new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = `https://www.paypal.com/sdk/js?client-id=${client_id}&currency=USD`;
          script.onload = () => resolve(window.paypal);
          script.onerror = () => reject(new Error("Could not load PayPal."));
          document.body.appendChild(script);
        }),
    ).catch((err) => {
      scriptPromise = null; // allow a retry next time
      throw err;
    });
  }
  return scriptPromise;
}

function PayPalButton({ orderId, onPaid }) {
  const containerRef = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let buttons;
    let cancelled = false; // set when React removes (or re-runs) this effect

    loadPayPalScript()
      .then((paypal) => {
        // React's development mode runs effects twice: only the live one may draw
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = "";

        buttons = paypal.Buttons({
          // 2. button clicked: ask OUR backend to create the PayPal order
          createOrder: async () => {
            setError("");
            const data = await createPayPalOrder(orderId);
            return data.id;
          },
          // 3. customer approved in the popup: ask OUR backend to take the money
          onApprove: async (data) => {
            await capturePayPalOrder(orderId, data.orderID);
            onPaid();
          },
          onCancel: () => setError("Payment cancelled. You can try again."),
          onError: (err) => setError(err?.message || "PayPal payment failed."),
        });
        // rejects if the box disappeared meanwhile, which is harmless
        buttons.render(containerRef.current).catch(() => {});
      })
      .catch((err) => !cancelled && setError(err.message));

    return () => {
      cancelled = true;
      buttons?.close?.().catch(() => {});
    };
  }, [orderId]);

  return (
    <div>
      <div ref={containerRef} />
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}

export default PayPalButton;
