// ADMIN USERS: promote, demote and block people.
import { useState } from "react";
import { getAdminUsers, updateAdminUser } from "../../api";
import Badge from "../../components/Badge";
import PageTitle from "../../components/PageTitle";
import Pager from "../../components/Pager";
import SearchBox from "../../components/SearchBox";
import { Empty, ErrorBox, Loading } from "../../components/Status";
import { useAuth } from "../../context/AuthContext";
import { usePaged } from "../../hooks/usePaged";
import { formatDate } from "../../utils";

const ROLES = ["customer", "vendor", "admin"];

// What happens behind the scenes (the server does all of this):
//   -> vendor    an approved shop is created if the user has none
//   -> admin     the user may also enter Django's /admin/ site
//   vendor -> something else   the shop is hidden (nothing is deleted)
function AdminUsers() {
  const { user: me } = useAuth();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const { rows, count, loading, error, reload } = usePaged(getAdminUsers, { page, search, role });
  const [actionError, setActionError] = useState("");

  async function change(user, data, question) {
    if (!window.confirm(question)) {
      reload(); // put the dropdown back to what it was
      return;
    }
    setActionError("");
    try {
      await updateAdminUser(user.id, data);
    } catch (err) {
      setActionError(err.message);
    }
    reload();
  }

  return (
    <>
      <PageTitle title="Users & roles" subtitle="Promote or demote people and block accounts.">
        <select className="input !w-40" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r} value={r} className="capitalize">{r}</option>)}
        </select>
        <SearchBox placeholder="Name or email..." onSearch={(text) => { setSearch(text); setPage(1); }} />
      </PageTitle>

      <ErrorBox message={error || actionError} />

      <div className="card mt-4 overflow-hidden">
        {loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title="No users found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr>
                  <th className="th">User</th><th className="th">Role</th><th className="th">Status</th>
                  <th className="th">Joined</th><th className="th text-right">Account</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((u) => {
                  const itsMe = u.id === me.id;
                  return (
                    <tr key={u.id}>
                      <td className="td">
                        <p className="font-medium">{u.username} {itsMe && <span className="text-xs text-stone-400">(you)</span>}</p>
                        <p className="text-xs text-stone-500">{u.email || "no email"}</p>
                      </td>
                      <td className="td">
                        <select
                          className="input !w-32 !py-1.5 capitalize"
                          value={u.role}
                          disabled={itsMe}
                          title={itsMe ? "You cannot change your own role" : "Change this person's role"}
                          onChange={(e) =>
                            change(u, { role: e.target.value }, `Change ${u.username} from ${u.role} to ${e.target.value}?`)
                          }
                        >
                          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </td>
                      <td className="td"><Badge value={u.is_active ? "active" : "blocked"} /></td>
                      <td className="td text-stone-500">{formatDate(u.date_joined)}</td>
                      <td className="td">
                        <div className="flex justify-end">
                          {u.is_active ? (
                            <button
                              className="btn-outline btn-sm"
                              disabled={itsMe}
                              onClick={() => change(u, { is_active: false }, `Block ${u.username}? They will not be able to log in.`)}
                            >
                              Block
                            </button>
                          ) : (
                            <button className="btn btn-sm" onClick={() => change(u, { is_active: true }, `Unblock ${u.username}?`)}>
                              Unblock
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} count={count} onChange={setPage} />
      </div>
    </>
  );
}

export default AdminUsers;
