// ADMIN PRODUCTS: hide or delete any product.
import { useState } from "react";
import { deleteAdminProduct, getAdminProducts, updateAdminProduct } from "../../api";
import Badge from "../../components/Badge";
import PageTitle from "../../components/PageTitle";
import Pager from "../../components/Pager";
import SearchBox from "../../components/SearchBox";
import { Empty, ErrorBox, Loading } from "../../components/Status";
import { usePaged } from "../../hooks/usePaged";
import { formatPrice } from "../../utils";

function AdminProducts() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { rows, count, loading, error, reload } = usePaged(getAdminProducts, { page, search });
  const [actionError, setActionError] = useState("");

  async function run(action) {
    setActionError("");
    try {
      await action();
    } catch (err) {
      setActionError(err.message);
    }
    reload();
  }

  return (
    <>
      <PageTitle title="Products" subtitle="Hide or remove products from any shop.">
        <SearchBox placeholder="Product or shop..." onSearch={(text) => { setSearch(text); setPage(1); }} />
      </PageTitle>

      <ErrorBox message={error || actionError} />

      <div className="card mt-4 overflow-hidden">
        {loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title="No products found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr><th className="th">Product</th><th className="th">Shop</th><th className="th">Price</th><th className="th">Stock</th><th className="th">Status</th><th className="th text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td className="td font-medium">{p.title}<p className="text-xs font-normal text-stone-500">{p.category_name ?? "No category"}</p></td>
                    <td className="td">{p.vendor_name}</td>
                    <td className="td">{formatPrice(p.price)}</td>
                    <td className="td">{p.stock}</td>
                    <td className="td"><Badge value={p.is_active ? "active" : "hidden"} /></td>
                    <td className="td">
                      <div className="flex justify-end gap-2">
                        <button className="btn-outline btn-sm" onClick={() => run(() => updateAdminProduct(p.id, { is_active: !p.is_active }))}>
                          {p.is_active ? "Hide" : "Show"}
                        </button>
                        <button
                          className="btn-danger btn-sm"
                          onClick={() => window.confirm(`Delete "${p.title}"?`) && run(() => deleteAdminProduct(p.id))}
                        >
                          Delete
                        </button>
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
    </>
  );
}

export default AdminProducts;
