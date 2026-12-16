// JS ↔ Flutter Android bridge for the 3VIA native shell (mobile_app/).
// Safe no-op in regular web browsers.

interface NativeBridgeChannel {
  postMessage: (msg: string) => void;
}

declare global {
  interface Window {
    ThreeViaBridge?: NativeBridgeChannel;
    isThreeViaAndroid?: boolean;
    ThreeViaNativeAuthCallback?: (res: { idToken?: string; error?: string }) => void;
    ThreeViaHandleBack?: () => boolean;
    ThreeViaOnPause?: () => void;
    ThreeViaOnResume?: () => void;
  }
}

export function isAndroidApp(): boolean {
  return Boolean(
    window.ThreeViaBridge ||
      window.isThreeViaAndroid ||
      (typeof navigator !== 'undefined' && navigator.userAgent.includes('ThreeViaAndroid')),
  );
}

function postNative(payload: Record<string, unknown>): boolean {
  if (!window.ThreeViaBridge) return false;
  try {
    window.ThreeViaBridge.postMessage(JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function nativeGoogleSignIn(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!window.ThreeViaBridge) {
      reject(new Error('Native Android bridge unavailable'));
      return;
    }
    window.ThreeViaNativeAuthCallback = res => {
      window.ThreeViaNativeAuthCallback = undefined;
      if (res?.idToken) resolve(res.idToken);
      else reject(new Error(res?.error === 'cancelled' ? '' : res?.error || 'Google Sign-In failed'));
    };
    postNative({ action: 'google_sign_in' });
  });
}

export function nativeGoogleSignOut(): void {
  postNative({ action: 'google_sign_out' });
}

export function nativeShare(text: string, url = ''): boolean {
  return postNative({ action: 'share', text, url });
}

export function nativeShareFile(file: File, text: string, url = ''): Promise<boolean> {
  return new Promise(resolve => {
    if (!window.ThreeViaBridge) {
      resolve(false);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const caption = [text, url].filter(Boolean).join('\n');
      resolve(postNative({ action: 'share_image', dataUrl, text: caption, filename: file.name || '3via-card.png' }));
    };
    reader.onerror = () => resolve(false);
    reader.readAsDataURL(file);
  });
}

export function nativeHaptic(kind: 'light' | 'medium' | 'heavy' = 'light'): void {
  postNative({ action: 'haptic', kind });
}
