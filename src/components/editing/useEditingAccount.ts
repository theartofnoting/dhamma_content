import { useCallback, useEffect, useState } from "react";
import { clearCaches } from "../../services/suggestionLocalStore";

/** Firebase stays behind dynamic imports; without credentials the page is device-only. */
export interface EditingAccount {
  status: "loading" | "local" | "signedOut" | "signedIn";
  uid: string;
  displayName: string;
  isReviewer: boolean;
  /** "webview": opened inside Zalo/Messenger, where Google refuses sign-in. */
  error: "" | "webview" | "failed" | "unverified";
  errorDetail: string;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

type Snapshot = Pick<EditingAccount, "status" | "uid" | "displayName" | "isReviewer">;
const SIGNED_OUT: Snapshot = { status: "signedOut", uid: "", displayName: "", isReviewer: false };

function isInAppBrowser(): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|Viber|; wv\)/i.test(navigator.userAgent);
}

export function useEditingAccount(): EditingAccount {
  const [snapshot, setSnapshot] = useState<Snapshot>({ ...SIGNED_OUT, status: "loading" });
  const [error, setError] = useState<{ kind: EditingAccount["error"]; detail: string }>({
    kind: "",
    detail: "",
  });

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    void (async () => {
      try {
        const [client, { onAuthStateChanged }] = await Promise.all([
          import("../../services/firebaseClient"),
          import("firebase/auth"),
        ]);
        if (!active) return;
        if (!client.isFirebaseConfigured || !client.auth) {
          setSnapshot({ ...SIGNED_OUT, status: "local" });
          return;
        }
        unsubscribe = onAuthStateChanged(client.auth, async (user) => {
          if (!active) return;
          if (!user || !user.emailVerified) {
            if (user) setError({ kind: "unverified", detail: "" });
            setSnapshot(SIGNED_OUT);
            return;
          }
          const base: Snapshot = {
            status: "signedIn",
            uid: user.uid,
            displayName: user.displayName?.trim() ?? "",
            isReviewer: false,
          };
          setError({ kind: "", detail: "" });
          setSnapshot(base);
          try {
            const { verifyEditorAuthorization } = await import("../../services/proofreadStore");
            const access = await verifyEditorAuthorization(user);
            if (active && access.authorized && client.auth?.currentUser?.uid === user.uid) {
              setSnapshot({ ...base, isReviewer: true });
            }
          } catch {
            // Everyone can still propose; only reviewing needs this check.
          }
        });
      } catch {
        if (active) setSnapshot({ ...SIGNED_OUT, status: "local" });
      }
    })();
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(async () => {
    if (isInAppBrowser()) {
      setError({ kind: "webview", detail: "" });
      return;
    }
    setError({ kind: "", detail: "" });
    const client = await import("../../services/firebaseClient");
    try {
      await client.signInWithGooglePopup();
    } catch (err) {
      const raw = String((err as { code?: unknown })?.code ?? err);
      if (raw.includes("popup-closed") || raw.includes("cancelled-popup")) return;
      setError({ kind: "failed", detail: client.formatFirebaseAuthError(err) });
    }
  }, []);

  const signOut = useCallback(async () => {
    const { signOutFirebase } = await import("../../services/firebaseClient");
    clearCaches();
    await signOutFirebase();
  }, []);

  return { ...snapshot, error: error.kind, errorDetail: error.detail, signIn, signOut };
}
