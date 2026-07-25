import {
  initializeApp,
  getApps,
  getApp,
  cert,
  type App,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

let _app: App | null = null;

function getAdminApp(): App | null {
  if (_app) return _app;
  if (getApps().length > 0) {
    _app = getApp();
    return _app;
  }

 const projectId = process.env.FIREBASE_PROJECT_ID;
 const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
 const privateKey = process.env.FIREBASE_PRIVATE_KEY_B64
  ? Buffer.from(process.env.FIREBASE_PRIVATE_KEY_B64, "base64").toString("utf-8")
  : process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  console.log("HAS CARRIAGE RETURN:", privateKey?.includes("\r"));
  console.log("LINE COUNT:", privateKey?.split("\n").length);
  console.log("FIRST LINE:", JSON.stringify(privateKey?.split("\n")[0]));
  console.log("SECOND LINE:", JSON.stringify(privateKey?.split("\n")[1]));

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "Firebase Admin is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY."
    );
    return null;
  }

  try {
    _app = initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  } catch (error) {
    console.warn("Failed to initialize Firebase Admin SDK:", error);
  }

  return _app;
}

export interface DecodedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

export async function verifyFirebaseToken(
  idToken: string
): Promise<DecodedFirebaseToken | null> {
  const app = getAdminApp();

  if (app) {
    try {
      const decoded = await getAuth(app).verifyIdToken(idToken);
      if (decoded.email && decoded.email_verified) {
        return {
          uid: decoded.uid,
          email: decoded.email,
          emailVerified: decoded.email_verified,
          name: decoded.name,
          picture: decoded.picture,
        };
      }
    } catch (error) {
      console.warn("Firebase Admin verifyIdToken error:", error);
    }
  }
  // Never trust a client-provided token unless Firebase Admin verified its signature.
  return null;
}
