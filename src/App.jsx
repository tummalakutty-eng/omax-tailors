import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import Welcome from "./pages/Welcome";
import Dashboard from "./pages/Dashboard";
import CustomerForm from "./pages/CustomerForm";
import CustomerHistory from "./pages/CustomerHistory";
import ClothingSelection from "./pages/ClothingSelection";
import OrderDetails from "./pages/OrderDetails";
import Payments from "./pages/Payments";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import OwnerSignIn from "./pages/OwnerSignIn";
import ResetPassword from "./pages/ResetPassword";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./components/AppLayout";

export default function App() {
  const { loading } = useAuth();

  if (loading) return <div className="app-loading"><div className="spinner" />Restoring workspace session...</div>;

  return (
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/auth" element={<OwnerSignIn />} />
      <Route path="/auth/reset-password" element={<ResetPassword />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/customers" element={<CustomerHistory />} />
          <Route path="/customers/new" element={<CustomerForm />} />
          <Route path="/customers/:customerId" element={<CustomerHistory />} />
          <Route path="/customers/:customerId/edit" element={<CustomerForm />} />
          <Route path="/customers/:customerId/orders/new" element={<ClothingSelection />} />
          <Route path="/orders" element={<OrderDetails />} />
          <Route path="/orders/new" element={<ClothingSelection />} />
          <Route path="/orders/:orderId" element={<OrderDetails />} />
          <Route path="/measurements" element={<ClothingSelection />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
