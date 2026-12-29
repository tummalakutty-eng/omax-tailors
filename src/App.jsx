import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import Welcome from "./pages/Welcome";
import Dashboard from "./pages/Dashboard";
import CustomerForm from "./pages/CustomerForm";
import CustomerHistory from "./pages/CustomerHistory";
import ClothingSelection from "./pages/ClothingSelection";
import OrderDetails from "./pages/OrderDetails";
import Payments from "./pages/Payments";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import AppLayout from "./components/AppLayout";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/customers" element={<CustomerHistory />} />
        <Route path="/customers/new" element={<CustomerForm />} />
        <Route path="/customers/:id" element={<CustomerHistory />} />
        <Route path="/customers/:id/edit" element={<CustomerForm />} />
        <Route path="/orders" element={<OrderDetails />} />
        <Route path="/orders/new" element={<ClothingSelection />} />
        <Route path="/orders/:id" element={<OrderDetails />} />
        <Route path="/measurements" element={<ClothingSelection />} />
        <Route path="/payments" element={<Payments />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
