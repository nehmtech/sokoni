// ROLE GUARD: keeps the wrong role out of a portal (the server checks again).
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { canEnter, portalOf } from "../portals";
import { Loading } from "./Status";

// Guards a whole portal:  <RoleRoute portal="admin"><DashboardLayout .../></RoleRoute>
//  - not logged in      -> login page
//  - wrong role         -> that person's own dashboard
// (The REAL protection is on the server: every API call checks the role again.)
function RoleRoute({ portal, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (!canEnter(user, portal)) return <Navigate to={portalOf(user).base} replace />;
  return children;
}

export default RoleRoute;
