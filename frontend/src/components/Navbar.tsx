import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Building2, FileText, History, LogIn, LogOut, Settings, ShieldAlert, SlidersHorizontal, User, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleBadgeClass =
    user?.role === 'ROLE_BUSINESS'
      ? 'badge-violet'
      : user?.role === 'ROLE_SEC_ADMIN'
      ? 'badge-red'
      : 'badge-sky';

  const homePath =
    user?.role === 'ROLE_BUSINESS'
      ? '/business'
      : user?.role === 'ROLE_SEC_ADMIN'
      ? '/admin/security'
      : user
      ? '/wallet'
      : '/login';

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <NavLink to={homePath} className="brand-link">
            <span className="brand-logo">
              <Wallet size={19} />
            </span>
            <span className="brand-text">
              <strong>MiniWallet</strong>
              <span className="brand-currency">MMK</span>
            </span>
          </NavLink>

          {user && (
            <nav className="nav-links" aria-label="Main navigation">
              {(user.role === 'ROLE_USER' || user.role === 'ROLE_BUSINESS') && (
                <>
                  <NavLink
                    to="/wallet"
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Wallet size={16} />
                    <span>Consumer Wallet</span>
                  </NavLink>
                  <NavLink
                    to="/transactions"
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <History size={16} />
                    <span>Transactions</span>
                  </NavLink>
                </>
              )}

              {user.role === 'ROLE_BUSINESS' && (
                <NavLink
                  to="/business"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <Building2 size={16} />
                  <span>Platform Owner</span>
                </NavLink>
              )}

              {user.role === 'ROLE_SEC_ADMIN' && (
                <>
                  <NavLink
                    to="/admin/security"
                    end
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <ShieldAlert size={16} />
                    <span>Security Admin</span>
                  </NavLink>
                  <NavLink
                    to="/admin/security/logs"
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <FileText size={16} />
                    <span>System Logs</span>
                  </NavLink>
                  <NavLink
                    to="/admin/security/settings"
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <SlidersHorizontal size={16} />
                    <span>Security Settings</span>
                  </NavLink>
                </>
              )}

              <NavLink
                to="/account"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Settings size={16} />
                <span>Account</span>
              </NavLink>
            </nav>
          )}
        </div>

        <div className="navbar-right">
          {user ? (
            <div className="user-pill">
              <User size={14} style={{ color: 'var(--text-secondary)' }} />
              <span className="mono" style={{ fontSize: '0.84rem' }}>
                @{user.username}
              </span>
              <span className={`badge ${roleBadgeClass}`}>{user.role.replace('ROLE_', '')}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                <LogOut size={14} />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="user-pill">
              <NavLink to="/register" className="btn btn-ghost btn-sm">
                <span>Sign up</span>
              </NavLink>
              <NavLink to="/login" className="btn btn-primary btn-sm">
                <LogIn size={14} />
                <span>Sign in</span>
              </NavLink>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
