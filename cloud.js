// Firebase sync: Google sign-in + one Firestore document (kitchen/main) holding the shared menu and settings.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, doc, onSnapshot, setDoc, serverTimestamp, deleteField,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export function startCloud(config, { onAuth, onData, onError }) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = initializeFirestore(app, { localCache: persistentLocalCache() });
  const ref = doc(db, 'kitchen', 'main');
  let unsub = null;

  onAuthStateChanged(auth, user => {
    if (unsub) { unsub(); unsub = null; }
    onAuth(user);
    if (!user) return;
    unsub = onSnapshot(
      ref,
      snap => onData(snap.exists() ? snap.data() : null),
      err => onError(err),
    );
  });

  return {
    async signIn() {
      const provider = new GoogleAuthProvider();
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        const fallback = ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'];
        if (fallback.includes(e.code)) await signInWithRedirect(auth, provider);
        else throw e;
      }
    },
    signOut: () => signOut(auth),
    idToken: () => (auth.currentUser ? auth.currentUser.getIdToken() : Promise.resolve(null)),
    write: patch => setDoc(ref, { ...patch, updatedAt: serverTimestamp() }, { merge: true }),
    // Notification addresses, one per phone, in kitchen/push (same access rules as the menu).
    savePush: (deviceId, data) => setDoc(doc(db, 'kitchen', 'push'), { [deviceId]: data ?? deleteField() }, { merge: true }),
  };
}
