// VENDOR PRODUCTS: table, add/edit window and picture upload (FormData).
import { useEffect, useState } from "react";
import { deleteVendorProduct, getCategories, getVendorProducts, saveVendorProduct } from "../../api";
import Badge from "../../components/Badge";
import Modal from "../../components/Modal";
import PageTitle from "../../components/PageTitle";
import Pager from "../../components/Pager";
import { Empty, ErrorBox, Loading } from "../../components/Status";
import { usePaged } from "../../hooks/usePaged";
import { asList, formatPrice } from "../../utils";

const EMPTY = { title: "", category: "", price: "", stock: "", description: "", is_active: true };

function VendorProducts() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchText, setSearchText] = useState("");
  const { rows, count, loading, error, reload } = usePaged(getVendorProducts, { page, search });

  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null); // null = closed, {} = new product, {id..} = edit
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    getCategories().then((data) => setCategories(asList(data))).catch(() => {});
  }, []);

  async function handleDelete(product) {
    if (!window.confirm(`Delete "${product.title}"? This cannot be undone.`)) return;
    setActionError("");
    try {
      await deleteVendorProduct(product.id);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function toggleActive(product) {
    setActionError("");
    try {
      const data = new FormData();
      data.append("is_active", String(!product.is_active));
      await saveVendorProduct(product.id, data);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <>
      <PageTitle title="My products" subtitle="Add, edit, hide or remove what you sell.">
        <form
          onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(searchText); }}
          className="flex gap-2"
        >
          <input className="input !w-48" placeholder="Search..." value={searchText}
            onChange={(e) => setSearchText(e.target.value)} />
          <button className="btn-outline">Search</button>
        </form>
        <button className="btn" onClick={() => setEditing({})}>Add product</button>
      </PageTitle>

      <ErrorBox message={error || actionError} />

      <div className="card mt-4 overflow-hidden">
        {loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title="No products yet">Click "Add product" to list your first one.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr>
                  <th className="th">Product</th><th className="th">Price</th><th className="th">Stock</th>
                  <th className="th">Status</th><th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td className="td">
                      <div className="flex items-center gap-3">
                        {p.image ? (
                          <img src={p.image} alt="" className="h-10 w-10 rounded object-cover" />
                        ) : (
                          <div className="h-10 w-10 rounded bg-stone-200" />
                        )}
                        <div>
                          <p className="font-medium">{p.title}</p>
                          <p className="text-xs text-stone-500">{p.category_name ?? "No category"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td">{formatPrice(p.price)}</td>
                    <td className={`td font-semibold ${p.stock <= 5 ? "text-red-600" : ""}`}>{p.stock}</td>
                    <td className="td"><Badge value={p.is_active ? "active" : "hidden"} /></td>
                    <td className="td">
                      <div className="flex justify-end gap-2">
                        <button className="btn-outline btn-sm" onClick={() => setEditing(p)}>Edit</button>
                        <button className="btn-outline btn-sm" onClick={() => toggleActive(p)}>
                          {p.is_active ? "Hide" : "Show"}
                        </button>
                        <button className="btn-danger btn-sm" onClick={() => handleDelete(p)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} count={count} onChange={setPage} />
      </div>

      {editing && (
        <ProductForm
          product={editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }}
        />
      )}
    </>
  );
}

// The add / edit window.
function ProductForm({ product, categories, onClose, onSaved }) {
  const isEdit = Boolean(product.id);
  const [form, setForm] = useState(
    isEdit
      ? { title: product.title, category: product.category ?? "", price: product.price,
          stock: product.stock, description: product.description, is_active: product.is_active }
      : EMPTY,
  );
  const [image, setImage] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");

    // FormData (not JSON) because a file may be included
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      if (key === "category" && value === "") return; // no category chosen
      data.append(key, value);
    });
    if (image) data.append("image", image);

    try {
      await saveVendorProduct(product.id, data);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  return (
    <Modal title={isEdit ? `Edit ${product.title}` : "Add a product"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="title" className="label">Title</label>
          <input id="title" required className="input" value={form.title} onChange={set("title")} />
        </div>
        <div>
          <label htmlFor="category" className="label">Category</label>
          <select id="category" className="input" value={form.category} onChange={set("category")}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="price" className="label">Price (KSH)</label>
            <input id="price" type="number" step="0.01" min="0.01" required className="input"
              value={form.price} onChange={set("price")} />
          </div>
          <div>
            <label htmlFor="stock" className="label">In stock</label>
            <input id="stock" type="number" min="0" required className="input"
              value={form.stock} onChange={set("stock")} />
          </div>
        </div>
        <div>
          <label htmlFor="description" className="label">Description</label>
          <textarea id="description" rows={3} className="input" value={form.description} onChange={set("description")} />
        </div>
        <div>
          <label htmlFor="image" className="label">Picture {isEdit && "(leave empty to keep the current one)"}</label>
          <input id="image" type="file" accept="image/*" className="input"
            onChange={(e) => setImage(e.target.files[0] ?? null)} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_active}
            onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
          Show this product in the shop
        </label>

        <ErrorBox message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? "Saving..." : "Save product"}</button>
        </div>
      </form>
    </Modal>
  );
}

export default VendorProducts;
