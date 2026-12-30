import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { ChevronDown, LayoutDashboard, LogOut, Menu, Users, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";

const nav = [
  ["/dashboard", LayoutDashboard, "Dashboard"],
  ["/customers", Users, "Customers"],
];

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const { signOut, user } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    setLogoutError("");
    try {
      await signOut();
      navigate("/auth", { replace: true });
    } catch (error) {
      setLogoutError(error.message || "Unable to sign out.");
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <img src="/omax-logo.jpeg" alt="OMAX Tailors" />
          <button className="sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>
        </div>
        <nav className="sidebar-nav">
          {nav.map(([to, Icon, label]) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => isActive ? "active" : ""}>
              <Icon size={19} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      {open && <button className="sidebar-backdrop" onClick={() => setOpen(false)} aria-label="Close menu" />}
      <div className="main-shell">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <div className="topbar-actions">
            <button className="icon-button" aria-label="Sign out" onClick={handleSignOut}><LogOut size={19} /></button>
            <div className="profile-button"><span className="avatar">OM</span><span className="profile-name">{user?.email || "Owner"}</span><ChevronDown size={15} /></div>
          </div>
        </header>
        <main className="page-content">
          {logoutError && <div className="alert error" role="alert">{logoutError}</div>}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
