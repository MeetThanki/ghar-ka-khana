// Shared menu sync through Firebase (project: gkk-meals-mt).
// These values are public by design: access is controlled by Google sign-in + firestore.rules,
// which only allow the two brothers' emails.
// Set firebaseConfig back to null to make the app save on each phone instead.

export const firebaseConfig = {
  apiKey: 'AIzaSyCse97mxNqPFZ4VXGSD-re75pokRmSfr5g',
  authDomain: 'gkk-meals-mt.firebaseapp.com',
  projectId: 'gkk-meals-mt',
  storageBucket: 'gkk-meals-mt.firebasestorage.app',
  messagingSenderId: '188361032931',
  appId: '1:188361032931:web:2cafb185be14835259b1d6',
};

// Cloudflare Worker that sends "order sent" notifications and the daily reminders (worker/ folder).
// Empty = feature off.
export const notifyUrl = 'https://ghar-ka-khana.ghar-ka-khana-worker.workers.dev';
