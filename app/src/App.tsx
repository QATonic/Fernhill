import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { Role } from '../shared/types';
import { Layout } from './components/Layout';
import { Confirmation, Login, OrderDetail, Orders, Signup } from './pages/Account';
import { CartPage } from './pages/CartPage';
import { Checkout } from './pages/Checkout';
import { Home } from './pages/Home';
import { Forbidden, Help, NotFound } from './pages/Misc';
import { ProductDetail } from './pages/ProductDetail';
import { Search } from './pages/Search';
import {
  AdminLayout,
  AdminOrderDetail,
  AdminOrders,
  AdminProductEdit,
  AdminProductNew,
  AdminProducts,
  Dashboard,
} from './pages/admin/Admin';
import { Reports } from './pages/admin/Reports';
import { AuthProvider, CartProvider, StatusProvider, useAuth } from './state';

/**
 * Guards a page. Nobody logged in: go to the login page and come back afterwards.
 * Logged in with the wrong role: show the "no access" page.
 */
function Require({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { ready, account, expired } = useAuth();
  const location = useLocation();
  if (!ready) {
    return (
      <div className="page">
        <p>Loading…</p>
      </div>
    );
  }
  if (!account) {
    const returnTo = encodeURIComponent(location.pathname + location.search);
    const reason = expired ? 'reason=expired&' : '';
    return <Navigate to={`/login?${reason}returnTo=${returnTo}`} replace />;
  }
  if (!roles.includes(account.role)) return <Forbidden />;
  return <>{children}</>;
}

const STAFF: Role[] = ['admin', 'support'];
const ANYONE_LOGGED_IN: Role[] = ['customer', 'admin', 'support'];

export function App() {
  return (
    <BrowserRouter>
      <StatusProvider>
        <AuthProvider>
          <CartProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<Home />} />
                <Route path="/search" element={<Search />} />
                <Route path="/products/:slug" element={<ProductDetail />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/help" element={<Help />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route
                  path="/checkout"
                  element={
                    <Require roles={ANYONE_LOGGED_IN}>
                      <Checkout />
                    </Require>
                  }
                />
                <Route
                  path="/orders/:id/confirmation"
                  element={
                    <Require roles={['customer']}>
                      <Confirmation />
                    </Require>
                  }
                />
                <Route
                  path="/account/orders"
                  element={
                    <Require roles={['customer']}>
                      <Orders />
                    </Require>
                  }
                />
                <Route
                  path="/account/orders/:id"
                  element={
                    <Require roles={['customer']}>
                      <OrderDetail />
                    </Require>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <Require roles={STAFF}>
                      <AdminLayout />
                    </Require>
                  }
                >
                  <Route index element={<Dashboard />} />
                  <Route path="products" element={<AdminProducts />} />
                  <Route path="products/new" element={<AdminProductNew />} />
                  <Route path="products/:id" element={<AdminProductEdit />} />
                  <Route path="orders" element={<AdminOrders />} />
                  <Route path="orders/:id" element={<AdminOrderDetail />} />
                  <Route path="reports" element={<Reports />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </CartProvider>
        </AuthProvider>
      </StatusProvider>
    </BrowserRouter>
  );
}
