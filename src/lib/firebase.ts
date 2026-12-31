import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Pass firestoreDatabaseId explicitly — required for Enterprise / named Firestore databases.
// Force long polling because experimentalAutoDetectLongPolling (default since v9.22) still
// tries streaming WebChannel first, which stalls behind buffering proxies/antivirus/iframes.
// This app uses one-time reads/writes (no onSnapshot), so long polling avoids the 10s hang.
export const db = initializeFirestore(
  app,
  { experimentalForceLongPolling: true },
  firebaseConfig.firestoreDatabaseId,
);
export const auth = getAuth(app);

// Sync with firestore.rules -> isAdmin() when adding 2-3 co-developer emails.
export const ADMIN_EMAILS: readonly string[] = [
  'ktokmbk@gmail.com',
  '18911f@gmail.com',
  '17011f@gmail.com',
];

export function isAdminUser(user: User | null | undefined): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return ADMIN_EMAILS.includes(user.email.toLowerCase());
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

let connectionTested = false;

async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    console.warn('Browser is offline; skipping initial Firestore connection check.');
    return;
  }
  const hasRequiredConfig =
    Boolean(firebaseConfig.projectId) &&
    Boolean(firebaseConfig.apiKey) &&
    Boolean(firebaseConfig.firestoreDatabaseId);
  if (!hasRequiredConfig) {
    console.error('Please check your Firebase configuration.');
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn(
        'Cloud Firestore backend is temporarily unreachable; continuing in offline mode.',
      );
    }
  }
}

void testConnection();
