import { initializeApp } from 'firebase/app'
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
}

const app = initializeApp(firebaseConfig)

// initializeAuth (not getAuth) skips the popup/redirect providers: email/password only → smaller bundle.
// Same persistence order as getAuth, so existing sessions survive.
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
})

/**
 * Firestore applies writes to the local cache immediately, but the returned
 * promise only settles when the server acknowledges — which never happens
 * offline. Wait for the ack briefly, then let the UI move on; the write stays
 * queued and syncs on reconnect. Server rejections still surface as a toast.
 */
export function commit(promise, waitMs = 1500) {
  promise.catch(async (err) => {
    console.error('[firestore]', err)
    const { useToast } = await import('@/composables/useToast')
    useToast().error('El servidor rechazó un cambio. Recarga e intenta de nuevo.')
  })
  return Promise.race([promise, new Promise((resolve) => setTimeout(resolve, waitMs))])
}
