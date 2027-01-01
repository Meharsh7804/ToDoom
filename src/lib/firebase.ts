import { initializeApp, getApps, type FirebaseApp } from 'firebase/app'
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  GoogleAuthProvider,
  linkWithPopup,
  linkWithRedirect,
  getRedirectResult,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth'
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  type Firestore,
} from 'firebase/firestore'
import { getStorage as getFirebaseStorageInstance, type FirebaseStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId,
  )
}

let app: FirebaseApp | null = null
let auth: Auth | null = null
let db: Firestore | null = null
let persistenceEnabled = false

export function getFirebase(): { app: FirebaseApp | null; auth: Auth | null; db: Firestore | null } {
  if (!isFirebaseConfigured()) return { app: null, auth: null, db: null }
  if (app && auth && db) return { app, auth, db }

  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
  auth = getAuth(app)

  if (!persistenceEnabled) {
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      })
      persistenceEnabled = true
    } catch (err) {
      // Fallback: maybe already initialized (HMR) or multi-tab not supported
      console.warn('[firebase] persistent cache init failed, falling back to default Firestore', err)
      try {
        db = getFirestore(app)
      } catch {
        db = null
      }
    }
  } else {
    db = getFirestore(app)
  }

  return { app, auth, db }
}

export function getFirebaseStorage(): FirebaseStorage | null {
  const { app: firebaseApp } = getFirebase()
  if (!firebaseApp || !firebaseConfig.storageBucket) return null
  return getFirebaseStorageInstance(firebaseApp, `gs://${firebaseConfig.storageBucket}`)
}

export async function ensureAnonymousAuth(): Promise<User | null> {
  const { auth: a } = getFirebase()
  if (!a) return null

  // Handle redirect result (for mobile link flow)
  try {
    await getRedirectResult(a)
  } catch (err) {
    console.warn('[auth] redirect result error', err)
  }

  if (a.currentUser) return a.currentUser

  return new Promise<User | null>((resolve) => {
    const unsub = onAuthStateChanged(a, async (user) => {
      if (user) {
        unsub()
        resolve(user)
        return
      }
      try {
        const cred = await signInAnonymously(a)
        unsub()
        resolve(cred.user)
      } catch (err) {
        console.error('[auth] anonymous sign-in failed', err)
        unsub()
        resolve(null)
      }
    })
  })
}

export async function linkGoogleAccount(
  allowSwitch = false,
): Promise<{ ok: boolean; error?: string; user?: User }> {
  const { auth: a } = getFirebase()
  if (!a) return { ok: false, error: 'Firebase is not configured.' }
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  if (!a.currentUser) {
    try {
      const result = await signInWithPopup(a, provider)
      return { ok: true, user: result.user }
    } catch (err: unknown) {
      return { ok: false, error: friendlyAuthError(err) }
    }
  }
  try {
    const result = await linkWithPopup(a.currentUser, provider)
    return { ok: true, user: result.user }
  } catch (err: unknown) {
    const code = errorCode(err)
    if (code === 'auth/credential-already-in-use') {
      if (!allowSwitch) {
        return { ok: false, error: 'ACCOUNT_EXISTS' }
      }
      try {
        const result = await signInWithPopup(a, provider)
        return { ok: true, user: result.user }
      } catch (e) {
        return { ok: false, error: friendlyAuthError(e) }
      }
    }
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      try {
        await linkWithRedirect(a.currentUser, provider)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: friendlyAuthError(e) }
      }
    }
    return { ok: false, error: friendlyAuthError(err) }
  }
}

export async function signOutGoogleAccount(): Promise<void> {
  const { auth: a } = getFirebase()
  if (!a) throw new Error('Firebase is not configured.')
  await signOut(a)
}

function errorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String(err.code)
    : ''
}

function friendlyAuthError(err: unknown): string {
  const code = errorCode(err)
  const map: Record<string, string> = {
    'auth/popup-closed-by-user': 'Sign-in popup was closed before finishing.',
    'auth/cancelled-popup-request': 'Sign-in was cancelled.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/popup-blocked': 'Popup was blocked by the browser. Please allow popups and try again.',
    'auth/unauthorized-domain': 'This domain is not authorized in Firebase Auth. Add it in the Firebase console.',
    'auth/operation-not-allowed': 'Google sign-in is not enabled in your Firebase project.',
  }
  return map[code] || 'Could not link Google account. Please try again.'
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  const { auth: a } = getFirebase()
  if (!a) {
    cb(null)
    return () => {}
  }
  return onAuthStateChanged(a, cb)
}

export { GoogleAuthProvider }
