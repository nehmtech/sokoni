// SHOP SETTINGS: edit the shop's name and description.
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { updateShop } from "../../api";
import PageTitle from "../../components/PageTitle";
import { ErrorBox } from "../../components/Status";

function VendorShop() {
  const { shop, setShop } = useOutletContext();
  const [form, setForm] = useState({ shop_name: shop.shop_name, description: shop.description ?? "" });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSaved(false);
    setError("");
    try {
      setShop(await updateShop(form));
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle title="Shop settings" subtitle="This is how customers see your shop." />
      <form onSubmit={handleSubmit} className="card max-w-lg space-y-4 p-6">
        <div>
          <label htmlFor="shop_name" className="label">Shop name</label>
          <input id="shop_name" required className="input" value={form.shop_name}
            onChange={(e) => setForm({ ...form, shop_name: e.target.value })} />
        </div>
        <div>
          <label htmlFor="description" className="label">Description</label>
          <textarea id="description" rows={4} className="input" value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <ErrorBox message={error} />
        {saved && <p className="text-sm font-medium text-emerald-700">Saved.</p>}
        <button className="btn">Save</button>
      </form>
    </>
  );
}

export default VendorShop;
