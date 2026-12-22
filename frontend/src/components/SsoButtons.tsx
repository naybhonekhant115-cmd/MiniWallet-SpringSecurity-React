import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Fingerprint } from 'lucide-react';
import { walletApi } from '../api/walletApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../utils/formatters';
import { isWebAuthnSupported, performPasskeyLogin } from '../utils/webauthn';
import './SsoButtons.css';

export const SsoButtons: React.FC = () => {
  const { setSessionUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const handlePasskeyLogin = async () => {
    if (!isWebAuthnSupported()) {
      showToast('This browser does not support WebAuthn Passkeys.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const { options } = await walletApi.getPasskeyLoginOptions();
      const assertion = await performPasskeyLogin(options);
      const auth = await walletApi.verifyPasskeyLogin(assertion);
      if (!auth.token || !auth.user) {
        throw new Error('Authentication did not return a valid JWT session');
      }
      setSessionUser(auth.user, auth.token);
      showToast(`Signed in via Passkey as @${auth.user.username}`, 'success');
      if (auth.user.role === 'ROLE_BUSINESS') {
        navigate('/business');
      } else if (auth.user.role === 'ROLE_SEC_ADMIN') {
        navigate('/admin/security');
      } else {
        navigate('/wallet');
      }
    } catch (err) {
      showToast(extractApiError(err, 'Passkey sign-in failed or was cancelled'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sso-section">
      <div className="sso-divider">
        <span>Passwordless Authentication</span>
      </div>
      <div className="sso-grid">
        <button
          type="button"
          className="sso-btn"
          onClick={() => void handlePasskeyLogin()}
          disabled={busy}
        >
          <Fingerprint size={16} />
          <span>{busy ? 'Waiting for Passkey...' : 'Sign in with Passkey'}</span>
        </button>
      </div>
    </div>
  );
};
