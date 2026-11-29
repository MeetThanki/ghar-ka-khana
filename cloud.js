// Firebase sync: Google sign-in + one Firestore document (kitchen/main) holding the shared menu and settings.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, doc, onSnapshot, setDoc, serverTimestamp, deleteField,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export function startCloud(config, { onAuth, onData, onOrders, onError }) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = initializeFirestore(app, { localCache: persistentLocalCache() });
  const ref = doc(db, 'kitchen', 'main');
  const ordersRef = doc(db, 'kitchen', 'orders');
  let unsub = null;
  let unsubOrders = null;

  onAuthStateChanged(auth, user => {
    if (unsub) { unsub(); unsub = null; }
    if (unsubOrders) { unsubOrders(); unsubOrders = null; }
    onAuth(user);
    if (!user) return;
    unsub = onSnapshot(
      ref,
      snap => onData(snap.exists() ? snap.data() : null),
      err => onError(err),
    );
    // Order history, one field per meal per day: o20261130_morning, o20261130_dinner
    unsubOrders = onSnapshot(ordersRef, snap => onOrders(snap.exists() ? snap.data() : {}), err => onError(err));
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
    writeOrder: (key, order, removeKeys = []) => setDoc(ordersRef, {
      [key]: order,
      ...Object.fromEntries(removeKeys.map(k => [k, deleteField()])),
    }, { merge: true }),
    // Notification addresses, one per phone, in kitchen/push (same access rules as the menu).
    savePush: (deviceId, data) => setDoc(doc(db, 'kitchen', 'push'), { [deviceId]: data ?? deleteField() }, { merge: true }),
  };
}
