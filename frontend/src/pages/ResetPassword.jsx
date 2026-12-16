// The page the reset email links to: /reset-password?uid=..&token=..
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { confirmPasswordReset } from "../api";
import AuthShell from "../components/AuthShell";
import { ErrorBox } from "../components/Status";

function ResetPassword() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await confirmPasswordReset({ uid: params.get("uid"), token: params.get("token"), password });
      setDone(true);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AuthShell title="Choose a new password" subtitle="At least 8 characters.">
      {done ? (
        <>
          <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Your password was changed.</p>
          <Link to="/login" className="btn w-full">Log in</Link>
        </>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="password" className="label">New password</label>
            <input id="password" type="password" required minLength={8} autoFocus className="input" value={password}
              onChange={(e) => setPassword(e.target.value)} />
          </div>
          <ErrorBox message={error} />
          <button className="btn w-full">Save password</button>
        </form>
      )}
    </AuthShell>
  );
}

export default ResetPassword;
