import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import UpdatesPage from "./app/admin/updates/page.tsx";
import AdminDashboard from "./app/admin/page.tsx";
import LoginPage from "./app/login/page.tsx";
import UsersPage from "./app/admin/usuarios/page.tsx";
import AdminAnalyticsPage from "./app/admin/analytics/page.tsx";
import ManualPaymentsPage from "./app/admin/pagos/page.tsx";
import ActivationCardsPage from "./app/admin/tarjetas/page.tsx";
import ApklisClaimsPage from "./app/admin/reclamos-apklis/page.tsx";
import CatalogPage from "./app/admin/catalogo/page.tsx";
import BlogPage from "./app/admin/blog/page.tsx";
import AppReleasesPage from "./app/admin/versiones/page.tsx";
import DescubreModerationPage from "./app/admin/descubre/page.tsx";
import SupportPage from "./app/admin/soporte/page.tsx";
import SeguridadPage from "./app/admin/seguridad/page.tsx";

import AdminLayout from "./components/layouts/AdminLayout.tsx";
import ProtectedRoute from "./components/routing/ProtectedRoute.tsx";

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<BrowserRouter>
			<Routes>
				<Route path="/" element={<LoginPage />} />
				<Route
					path="/admin"
					element={
						<ProtectedRoute>
							<AdminLayout />
						</ProtectedRoute>
					}
				>
					<Route index element={<AdminDashboard />} />
					<Route path="analytics" element={<AdminAnalyticsPage />} />
					<Route path="usuarios" element={<UsersPage />} />
					<Route path="pagos" element={<ManualPaymentsPage />} />
					<Route path="tarjetas" element={<ActivationCardsPage />} />
					<Route path="reclamos-apklis" element={<ApklisClaimsPage />} />
					<Route path="catalogo" element={<CatalogPage />} />
					<Route path="blog" element={<BlogPage />} />
					<Route path="versiones" element={<AppReleasesPage />} />
					<Route path="descubre" element={<DescubreModerationPage />} />
					<Route path="updates" element={<UpdatesPage />} />
					<Route path="seguridad" element={<SeguridadPage />} />
					<Route path="soporte" element={<SupportPage />} />
				</Route>
			</Routes>
		</BrowserRouter>
	</StrictMode>,
);
