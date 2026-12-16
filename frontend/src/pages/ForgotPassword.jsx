// "Forgot password?": we email a link to choose a new one.
import { useState } from "react";
import { Link } from "react-router-dom";
import { requestPasswordReset } from "../api";
import AuthShell from "../components/AuthShell";
import { ErrorBox } from "../components/Status";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      const reply = await requestPasswordReset(email.trim());
      setSent(reply.detail);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AuthShell title="Reset your password" subtitle="Enter the email of your account.">
      {sent ? (
        <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{sent}</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" type="email" required autoFocus className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <ErrorBox message={error} />
          <button className="btn w-full">Send reset link</button>
        </form>
      )}
      <p className="text-center text-sm"><Link to="/login" className="text-emerald-700 hover:underline">Back to log in</Link></p>
    </AuthShell>
  );
}

export default ForgotPassword;
