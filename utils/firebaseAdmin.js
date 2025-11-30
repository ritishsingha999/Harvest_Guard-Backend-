const admin = require('firebase-admin');

// Initialize Firebase Admin (configure with your service account key)
// const serviceAccount = require('./path/to/serviceAccountKey.json');
// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount)
// });

module.exports = admin;
