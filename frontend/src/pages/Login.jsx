// LOG IN. Vendors and admins land in their dashboard, shoppers in the shop.
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ErrorBox } from "../components/Status";
import { portalOf } from "../portals";
import AuthShell from "../components/AuthShell";

function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from; // where to go after logging in (if we were sent here)

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const me = await login(username.trim(), password);
      // PORTALS: vendors and admins start in their dashboard, shoppers in the shop
      const home = me.role === "customer" && !me.is_admin ? "/" : portalOf(me).base;
      navigate(from ?? home, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to your Sokoni account.">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="username" className="label">Username</label>
          <input
            id="username"
            required
            autoFocus
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="input"
          />
        </div>

        <div>
          <label htmlFor="password" className="label">Password</label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
          />
        </div>


        <p className="-mt-2 text-right text-sm">
          <Link to="/forgot-password" className="text-emerald-700 hover:underline">Forgot password?</Link>
        </p>

        <ErrorBox message={error} />

        <button className="btn w-full" disabled={busy}>
          {busy ? "Logging in..." : "Log in"}
        </button>

        <p className="text-center text-sm text-stone-500">
          New here?{" "}
          <Link to="/register" state={{ from }} className="font-semibold text-emerald-700">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default Login;
