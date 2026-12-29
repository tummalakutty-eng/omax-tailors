import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { BarChart3, Bell, ChevronDown, CreditCard, LayoutDashboard, Menu, Ruler, Scissors, Settings, ShoppingBag, Users, X } from "lucide-react";

const nav = [
  ["/dashboard", LayoutDashboard, "Dashboard"],
  ["/customers", Users, "Customers"],
  ["/orders", ShoppingBag, "Orders"],
  ["/measurements", Ruler, "Measurements"],
  ["/payments", CreditCard, "Payments"],
  ["/reports", BarChart3, "Reports"],
  ["/settings", Settings, "Settings"],
];

export default function AppLayout() {
  const [open, setOpen] = useState(false);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Scissors size={22} /></div>
          <div><strong>OMAX</strong><span>TAILORS</span></div>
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
            <button className="icon-button" aria-label="Notifications"><Bell size={19} /></button>
            <button className="profile-button"><span className="avatar">OM</span><span className="profile-name">OMAX Admin</span><ChevronDown size={15} /></button>
          </div>
        </header>
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  );
}
