import { Navigate, Route, Routes } from "react-router-dom";
import LoginPage from "./pages/LoginPage";
import AdminLayout from "./layouts/AdminLayout";
import TenantsPage from "./pages/TenantsPage";
import TenantDetailPage from "./pages/TenantDetailPage";
import ServiceTemplatesPage from "./pages/ServiceTemplatesPage";
import PackageTemplatesPage from "./pages/PackageTemplatesPage";

function Private({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem("saas_token");
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <Private>
            <AdminLayout />
          </Private>
        }
      >
        <Route index element={<Navigate to="/tenants" replace />} />
        <Route path="tenants" element={<TenantsPage />} />
        <Route path="tenants/:id" element={<TenantDetailPage />} />
        <Route path="services" element={<ServiceTemplatesPage />} />
        <Route path="packages" element={<PackageTemplatesPage />} />
      </Route>
    </Routes>
  );
}
