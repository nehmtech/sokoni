// ADMIN VENDORS: approve or revoke shops.
import { useState } from "react";
import { getAdminVendors, updateAdminVendor } from "../../api";
import Badge from "../../components/Badge";
import PageTitle from "../../components/PageTitle";
import Pager from "../../components/Pager";
import { Empty, ErrorBox, Loading } from "../../components/Status";
import { usePaged } from "../../hooks/usePaged";

const TABS = [
  { key: "false", label: "Waiting for approval" },
  { key: "true", label: "Approved" },
  { key: "", label: "All" },
];

function AdminVendors() {
  const [approved, setApproved] = useState("false");
  const [page, setPage] = useState(1);
  const { rows, count, loading, error, reload } = usePaged(getAdminVendors, { approved, page });
  const [actionError, setActionError] = useState("");

  async function setApproval(vendor, value) {
    setActionError("");
    try {
      await updateAdminVendor(vendor.id, { is_approved: value });
    } catch (err) {
      setActionError(err.message);
    }
    reload();
  }

  return (
    <>
      <PageTitle title="Vendors" subtitle="Approving a shop makes its owner a vendor and shows its products." />

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => { setApproved(tab.key); setPage(1); }}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${
              approved === tab.key
                ? "border-(--accent-600) bg-(--accent-600) text-white"
                : "border-stone-300 bg-white text-stone-600 hover:bg-stone-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <ErrorBox message={error || actionError} />

      <div className="card mt-4 overflow-hidden">
        {loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title="No shops here" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr><th className="th">Shop</th><th className="th">Owner</th><th className="th">Products</th><th className="th">Status</th><th className="th text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((v) => (
                  <tr key={v.id}>
                    <td className="td">
                      <p className="font-medium">{v.shop_name}</p>
                      <p className="max-w-xs truncate text-xs text-stone-500">{v.description}</p>
                    </td>
                    <td className="td">{v.username}<p className="text-xs text-stone-500">{v.email}</p></td>
                    <td className="td">{v.product_count}</td>
                    <td className="td"><Badge value={v.is_approved ? "approved" : "pending"} /></td>
                    <td className="td">
                      <div className="flex justify-end">
                        {v.is_approved ? (
                          <button className="btn-outline btn-sm" onClick={() => window.confirm(`Revoke ${v.shop_name}? Its products will be hidden.`) && setApproval(v, false)}>
                            Revoke
                          </button>
                        ) : (
                          <button className="btn btn-sm" onClick={() => setApproval(v, true)}>Approve</button>
                        )}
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

export default AdminVendors;
