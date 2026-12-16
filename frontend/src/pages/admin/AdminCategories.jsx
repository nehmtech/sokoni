// ADMIN CATEGORIES: add, rename and delete. A compact example of CRUD.
import { useEffect, useState } from "react";
import { deleteAdminCategory, getAdminCategories, saveAdminCategory } from "../../api";
import PageTitle from "../../components/PageTitle";
import { Empty, ErrorBox, Loading } from "../../components/Status";
import { asList } from "../../utils";

function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [editId, setEditId] = useState(null); // which row is being renamed
  const [editName, setEditName] = useState("");

  async function load() {
    try {
      setCategories(asList(await getAdminCategories()));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function run(action) {
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.message);
    }
    await load();
  }

  return (
    <>
      <PageTitle title="Categories" subtitle="The groups customers use to filter products." />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => { await saveAdminCategory(null, name); setName(""); });
        }}
        className="mb-4 flex max-w-md gap-2"
      >
        <input className="input" required placeholder="New category name" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn">Add</button>
      </form>

      <ErrorBox message={error} />

      <div className="card mt-4 overflow-hidden">
        {loading ? (
          <Loading />
        ) : categories.length === 0 ? (
          <Empty title="No categories yet" />
        ) : (
          <ul className="divide-y divide-stone-100">
            {categories.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                {editId === c.id ? (
                  <form
                    className="flex flex-1 gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(async () => { await saveAdminCategory(c.id, editName); setEditId(null); });
                    }}
                  >
                    <input className="input" autoFocus required value={editName} onChange={(e) => setEditName(e.target.value)} />
                    <button className="btn btn-sm">Save</button>
                    <button type="button" className="btn-outline btn-sm" onClick={() => setEditId(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-stone-400">/{c.slug}</p>
                    </div>
                    <div className="flex gap-2">
                      <button className="btn-outline btn-sm" onClick={() => { setEditId(c.id); setEditName(c.name); }}>Rename</button>
                      <button
                        className="btn-danger btn-sm"
                        onClick={() => window.confirm(`Delete "${c.name}"? Its products stay, but lose this category.`) && run(() => deleteAdminCategory(c.id))}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export default AdminCategories;
