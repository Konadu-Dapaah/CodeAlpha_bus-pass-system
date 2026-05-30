// ================================================================
// firebase.js — Shared Firebase Configuration
//
// ⚠️  SETUP (do this ONCE before running anything):
//
//  1. Go to firebase.google.com → sign in with Google
//  2. Click "Add Project" → name it "ghana-bus-pass" → Continue
//  3. Disable Google Analytics → Create Project
//  4. Click the </> web icon → name the app "BusPassApp" → Register
//  5. COPY the firebaseConfig object shown and PASTE it below
//  6. Back in Firebase Console:
//       • Authentication → Get Started → Email/Password → ENABLE → Save
//       • Firestore Database → Create Database → Start in Test Mode → Done
//  7. Save this file — you're ready to run
// ================================================================

import { initializeApp }   from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getAuth }         from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
import { getFirestore }    from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";

// ── PASTE YOUR CONFIG HERE ────────────────────────────────────
const firebaseConfig = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT_ID.firebaseapp.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId:             "YOUR_APP_ID"
};
// ─────────────────────────────────────────────────────────────

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db   = getFirestore(app);