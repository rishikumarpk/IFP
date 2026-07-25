import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signOut,
  signInWithPopup,
} from "firebase/auth";

// Real Firebase project config — ifp-thermaleye
const firebaseConfig = {
  apiKey: "AIzaSyD8d28ChvBo_Lh57Xu9INUE9mYORIbmz9c",
  authDomain: "ifp-thermaleye.firebaseapp.com",
  projectId: "ifp-thermaleye",
  storageBucket: "ifp-thermaleye.firebasestorage.app",
  messagingSenderId: "945357390384",
  appId: "1:945357390384:web:253281ecd3712f1d7be3f5",
  measurementId: "G-KTJ2NXRP57",
};

export const isFirebaseConfigured = true;

const app =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
// Always show the Google account picker instead of silently reusing a prior account.
googleProvider.setCustomParameters({ prompt: "select_account" });

/**
 * Opens the Google Sign-In popup and returns the Firebase ID token.
 * Only pre-registered admin emails are accepted by the backend.
 */
export async function signInWithGoogle(): Promise<string> {
  const result = await signInWithPopup(auth, googleProvider);
  const idToken = await result.user.getIdToken();
  return idToken;
}

/** Clear Firebase's local session when the backend rejects the account. */
export function signOutFromGoogle(): Promise<void> {
  return signOut(auth);
}
