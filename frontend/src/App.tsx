import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ToastContainer } from './components/ToastContainer';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AccountPage } from './pages/AccountPage';
import { BusinessPage } from './pages/BusinessPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { SecurityAdminPage } from './pages/SecurityAdminPage';
import { SecuritySettingsPage } from './pages/SecuritySettingsPage';
import { SystemLogsPage } from './pages/SystemLogsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { WalletPage } from './pages/WalletPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <div className="app-shell">
            <Navbar />
            <main className="main-container">
              <Routes>
                <Route path="/" element={<Navigate to="/wallet" replace />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                <Route element={<ProtectedRoute allowedRoles={['ROLE_USER', 'ROLE_BUSINESS']} />}>
                  <Route path="/wallet" element={<WalletPage />} />
                  <Route path="/transactions" element={<TransactionsPage />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={['ROLE_USER', 'ROLE_BUSINESS', 'ROLE_SEC_ADMIN']} />}>
                  <Route path="/account" element={<AccountPage />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={['ROLE_BUSINESS']} />}>
                  <Route path="/business" element={<BusinessPage />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={['ROLE_SEC_ADMIN']} />}>
                  <Route path="/admin/security" element={<SecurityAdminPage />} />
                  <Route path="/admin/security/logs" element={<SystemLogsPage />} />
                  <Route path="/admin/security/settings" element={<SecuritySettingsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/wallet" replace />} />
              </Routes>
            </main>
            <footer
              style={{
                borderTop: '1px solid var(--border-subtle)',
                padding: '14px 20px',
                textAlign: 'center',
                fontSize: '0.8rem',
                color: 'var(--text-muted)',
              }}
            >
              Need help or account support? Contact Admin:{' '}
              <a href="mailto:levilyonin@gmail.com">levilyonin@gmail.com</a>
            </footer>
            <ToastContainer />
          </div>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
};

export default App;
