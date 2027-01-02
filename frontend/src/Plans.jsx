import { useEffect, useState } from "react";
import { createRazorpayOrder, fetchWallet, IN_ANDROID_APP } from "./api.js";
import { ErrorAlert } from "./ui.jsx";

// Shown to guests and while the wallet loads; the server's list wins once it arrives.
const DEFAULT_PACKS = {
  starter_49: { label: "Starter", amount_inr: 49, credits: 150 },
  reader_99: { label: "Reader", amount_inr: 99, credits: 360 },
  family_199: { label: "Family", amount_inr: 199, credits: 850 },
};

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error("Could not load the payment window. Check your connection."));
    };
    document.head.appendChild(script);
  });
}

export default function Plans({ active, user, onRequireAuth, notify }) {
  const [wallet, setWallet] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const refresh = () => fetchWallet().then(setWallet);

  useEffect(() => {
    if (active && user) refresh().catch((e) => setError(e.message));
  }, [active, user]);

  const buy = async (packId) => {
    if (!user) return onRequireAuth?.();
    setBusy(packId);
    setError("");
    try {
      const { key_id, order, pack } = await createRazorpayOrder(packId);
      await loadCheckout();
      const checkout = new window.Razorpay({
        key: key_id,
        order_id: order.id,
        name: "Ink n Lens",
        description: `${pack.label}: ${pack.credits} credits`,
        prefill: { name: user.name, email: user.email || "", contact: user.phone || "" },
        handler: () => {
          notify("Payment received. Credits arrive in a few seconds.");
          [3000, 10000, 30000].forEach((ms) => setTimeout(() => refresh().catch(() => {}), ms));
        },
      });
      checkout.open();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  if (IN_ANDROID_APP) {
    return (
      <div className="plans">
        <h2>Credits</h2>
        <p className="note">
          {user && wallet ? `You have ${wallet.credits} credits. ` : ""}
          Every account is topped up to {wallet?.free_daily ?? 30} free credits each day at 5:30 am IST.
        </p>
        <ErrorAlert message={error} />
      </div>
    );
  }

  const packs = wallet?.packs || DEFAULT_PACKS;
  const off = Boolean(user && wallet && !wallet.payments_enabled);

  return (
    <div className="plans">
      <div>
        <h2>Upgrade plans</h2>
        <p className="note">
          {user && wallet ? `You have ${wallet.credits} credits. ` : ""}
          Free accounts are topped up to {wallet?.free_daily ?? 30} credits every day. Plans are paid month by
          month with no auto-debit, bought credits carry over, and each payment unlocks Epic for 30 days.
        </p>
      </div>
      <ErrorAlert message={error} />
      <div className="plan-grid">
        {Object.entries(packs).map(([id, p]) => (
          <div key={id} className={id === "reader_99" ? "plan-card popular" : "plan-card"}>
            <h3>
              {p.label}
              {id === "reader_99" && <span className="model-badge">Suggested</span>}
            </h3>
            <div className="plan-price">₹{p.amount_inr}<small> / month</small></div>
            <ul>
              <li>{p.credits} credits</li>
              <li>Epic stories (about 2,000–2,500 words)</li>
              <li>About {Math.floor(p.credits / 4)} text stories</li>
              <li>or {Math.floor(p.credits / 5)} narrations</li>
            </ul>
            <button type="button" className="run" disabled={Boolean(busy) || off} onClick={() => buy(id)}>
              {!user ? "Sign in to upgrade" : busy === id ? "Opening…" : off ? "Coming soon" : `Pay ₹${p.amount_inr}`}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
