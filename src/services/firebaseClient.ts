import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from "firebase/firestore";

interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

const localConfigModules = import.meta.glob<{ default: FirebaseAppletConfig }>(
  "../../firebase-applet-config.json",
  { eager: true }
);
const localFileConfig: Partial<FirebaseAppletConfig> =
  Object.values(localConfigModules)[0]?.default ?? {};

const env = import.meta.env as Record<string, string | undefined>;
const firebaseConfig: FirebaseAppletConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim() || localFileConfig.apiKey || "",
  authDomain:
    env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || localFileConfig.authDomain || "",
  projectId:
    env.VITE_FIREBASE_PROJECT_ID?.trim() || localFileConfig.projectId || "",
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ||
    localFileConfig.storageBucket ||
    "",
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    localFileConfig.messagingSenderId ||
    "",
  appId: env.VITE_FIREBASE_APP_ID?.trim() || localFileConfig.appId || "",
  firestoreDatabaseId:
    env.VITE_FIREBASE_DATABASE_ID?.trim() ||
    localFileConfig.firestoreDatabaseId ||
    undefined,
};

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app: FirebaseApp = initializeApp(firebaseConfig);
export const db: Firestore = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
export const auth: Auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let hasRunConnectionCheck = false;

/**
 * Startup connectivity check verifying Firestore reachability and surfacing
 * configuration errors cleanly without disrupting public readers.
 */
export async function testFirebaseConnection(): Promise<void> {
  if (hasRunConnectionCheck) return;
  hasRunConnectionCheck = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testFirebaseConnection();

/**
 * Structured Firestore error handler conforming to FirestoreErrorInfo.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFirebaseAuthError(error: unknown): string {
  const raw =
    error instanceof Error ? error.message : String(error ?? "Sign-in failed.");
  if (raw.includes("auth/unauthorized-domain")) {
    const host =
      typeof window !== "undefined" ? window.location.hostname : "this domain";
    return `Domain "${host}" is not yet in Firebase Authorized Domains for project "${firebaseConfig.projectId}". Please add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (raw.includes("auth/popup-blocked")) {
    return "Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.";
  }
  return raw;
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}
