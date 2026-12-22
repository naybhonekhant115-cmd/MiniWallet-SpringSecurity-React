function base64UrlToArrayBuffer(base64Url: string): ArrayBuffer {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = window.atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    !!navigator.credentials
  );
}

export async function performPasskeyRegistration(
  serverOptions: Record<string, unknown>,
  label: string
): Promise<{
  id: string;
  rawId: string;
  label: string;
  response: Record<string, string>;
}> {
  const userObj = serverOptions.user as Record<string, string>;
  const excludeList = ((serverOptions.excludeCredentials as Array<{ id: string; type: PublicKeyCredentialType }>) ?? []).map(
    (c) => ({
      type: c.type,
      id: base64UrlToArrayBuffer(c.id),
    })
  );

  const publicKey: PublicKeyCredentialCreationOptions = {
    challenge: base64UrlToArrayBuffer(String(serverOptions.challenge)),
    rp: serverOptions.rp as PublicKeyCredentialRpEntity,
    user: {
      id: base64UrlToArrayBuffer(userObj.id),
      name: userObj.name,
      displayName: userObj.displayName,
    },
    pubKeyCredParams: serverOptions.pubKeyCredParams as PublicKeyCredentialParameters[],
    timeout: (serverOptions.timeout as number) ?? 60000,
    attestation: (serverOptions.attestation as AttestationConveyancePreference) ?? 'none',
    excludeCredentials: excludeList,
    authenticatorSelection: serverOptions.authenticatorSelection as AuthenticatorSelectionCriteria,
  };

  const credential = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
  if (!credential) {
    throw new Error('Passkey registration was cancelled.');
  }

  const attResponse = credential.response as AuthenticatorAttestationResponse;
  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    label,
    response: {
      clientDataJSON: arrayBufferToBase64Url(attResponse.clientDataJSON),
      attestationObject: arrayBufferToBase64Url(attResponse.attestationObject),
    },
  };
}

export async function performPasskeyLogin(
  serverOptions: Record<string, unknown>
): Promise<{
  id: string;
  rawId: string;
  response: Record<string, string>;
}> {
  const allowList = ((serverOptions.allowCredentials as Array<{ id: string; type: PublicKeyCredentialType }>) ?? []).map(
    (c) => ({
      type: c.type,
      id: base64UrlToArrayBuffer(c.id),
    })
  );

  const publicKey: PublicKeyCredentialRequestOptions = {
    challenge: base64UrlToArrayBuffer(String(serverOptions.challenge)),
    rpId: serverOptions.rpId ? String(serverOptions.rpId) : undefined,
    timeout: (serverOptions.timeout as number) ?? 60000,
    userVerification: (serverOptions.userVerification as UserVerificationRequirement) ?? 'preferred',
    allowCredentials: allowList.length > 0 ? allowList : undefined,
  };

  const assertion = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
  if (!assertion) {
    throw new Error('Passkey sign-in was cancelled.');
  }

  const assertResponse = assertion.response as AuthenticatorAssertionResponse;
  return {
    id: assertion.id,
    rawId: arrayBufferToBase64Url(assertion.rawId),
    response: {
      clientDataJSON: arrayBufferToBase64Url(assertResponse.clientDataJSON),
      authenticatorData: arrayBufferToBase64Url(assertResponse.authenticatorData),
      signature: arrayBufferToBase64Url(assertResponse.signature),
    },
  };
}
