// MY PROFILE: two independent forms (details and password).
import { useState } from "react";
import { changePassword, updateMe } from "../../api";
import PageTitle from "../../components/PageTitle";
import { ErrorBox } from "../../components/Status";
import { useAuth } from "../../context/AuthContext";

function CustomerProfile() {
  const { user, refreshUser } = useAuth();

  // ----- details -----
  const [form, setForm] = useState({
    first_name: user.first_name ?? "",
    last_name: user.last_name ?? "",
    email: user.email ?? "",
    phone: user.phone ?? "",
  });
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");

  async function saveDetails(e) {
    e.preventDefault();
    setSaved("");
    setError("");
    try {
      await updateMe(form);
      await refreshUser();
      setSaved("Your details were saved.");
    } catch (err) {
      setError(err.message);
    }
  }

  // ----- password -----
  const [pw, setPw] = useState({ old: "", next: "" });
  const [pwSaved, setPwSaved] = useState("");
  const [pwError, setPwError] = useState("");

  async function savePassword(e) {
    e.preventDefault();
    setPwSaved("");
    setPwError("");
    try {
      await changePassword(pw.old, pw.next);
      setPw({ old: "", next: "" });
      setPwSaved("Password changed.");
    } catch (err) {
      setPwError(err.message);
    }
  }

  const field = (name, label, type = "text") => (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <input
        id={name}
        type={type}
        className="input"
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
      />
    </div>
  );

  return (
    <>
      <PageTitle title="My profile" subtitle={`Signed in as ${user.username}`} />

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveDetails} className="card space-y-4 p-5">
          <h2 className="text-lg font-bold">Your details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("first_name", "First name")}
            {field("last_name", "Last name")}
          </div>
          {field("email", "Email (we send your order updates here)", "email")}
          {field("phone", "Phone")}
          <ErrorBox message={error} />
          {saved && <p className="text-sm font-medium text-emerald-700">{saved}</p>}
          <button className="btn">Save changes</button>
        </form>

        <form onSubmit={savePassword} className="card h-fit space-y-4 p-5">
          <h2 className="text-lg font-bold">Change password</h2>
          <div>
            <label htmlFor="old" className="label">Current password</label>
            <input id="old" type="password" required className="input" value={pw.old}
              onChange={(e) => setPw({ ...pw, old: e.target.value })} />
          </div>
          <div>
            <label htmlFor="next" className="label">New password</label>
            <input id="next" type="password" required className="input" value={pw.next}
              onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          </div>
          <ErrorBox message={pwError} />
          {pwSaved && <p className="text-sm font-medium text-emerald-700">{pwSaved}</p>}
          <button className="btn">Change password</button>
        </form>
      </div>
    </>
  );
}

export default CustomerProfile;
