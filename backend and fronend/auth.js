// ================================================================
// auth.js — Login, Signup & Password Reset (Firebase Auth)
//
// HOW IT WORKS:
//  • Signup:  createUserWithEmailAndPassword → saves name, phone,
//             email to Firestore 'users' collection
//  • Login:   signInWithEmailAndPassword → redirects to dashboard
//  • Reset:   sendPasswordResetEmail → user gets a reset link
//
// Credentials are stored in Firebase — passengers can sign in
// from any device with their email and password.
// ================================================================

import { auth, db } from './firebase.js';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
import { doc, setDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";


// ── If already logged in, redirect away from login page ───────
onAuthStateChanged(auth, (user) => {
  if (user) {
    const pending = sessionStorage.getItem('pendingRouteId');
    if (pending) {
      sessionStorage.setItem('routeId', pending);
      sessionStorage.setItem('date', sessionStorage.getItem('pendingDate') || '');
      sessionStorage.removeItem('pendingRouteId');
      sessionStorage.removeItem('pendingDate');
      window.location.href = 'booking.html';
    } else {
      window.location.href = 'dashboard.html';
    }
  }
});


// ── Tab switching ─────────────────────────────────────────────
window.showTab = function (tab) {
  const isLogin = tab === 'login';
  document.getElementById('loginForm').style.display  = isLogin ? 'block' : 'none';
  document.getElementById('signupForm').style.display = isLogin ? 'none'  : 'block';
  document.getElementById('tabLogin').classList.toggle('active',  isLogin);
  document.getElementById('tabSignup').classList.toggle('active', !isLogin);
  clearAllAlerts();
};


// ── Forgot password toggle ────────────────────────────────────
window.showForgot = function () {
  const panel = document.getElementById('forgotPanel');
  panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
};


// ── Helpers ───────────────────────────────────────────────────
function showAlert(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add('show');
}
function hideAlert(id) {
  const el = document.getElementById(id);
  el.classList.remove('show');
  el.textContent = '';
}
function clearAllAlerts() {
  ['loginErr','signupErr','signupOk','resetErr','resetOk'].forEach(hideAlert);
}
window.clearSignupErr = () => hideAlert('signupErr');

function setLoading(btn, spinner, text, loading, label) {
  document.getElementById(btn).disabled  = loading;
  document.getElementById(spinner).style.display = loading ? 'block' : 'none';
  document.getElementById(text).textContent = loading ? 'Please wait...' : label;
}


// ── Password strength checker ─────────────────────────────────
window.checkStrength = function (pass) {
  const bar   = document.getElementById('strengthBar');
  const fill  = document.getElementById('strengthFill');
  const label = document.getElementById('strengthLabel');

  if (!pass) {
    bar.style.display   = 'none';
    label.style.display = 'none';
    return;
  }

  bar.style.display   = 'block';
  label.style.display = 'block';

  let score = 0;
  if (pass.length >= 6)                      score++;
  if (pass.length >= 10)                     score++;
  if (/[A-Z]/.test(pass))                    score++;
  if (/[0-9]/.test(pass))                    score++;
  if (/[^A-Za-z0-9]/.test(pass))            score++;

  const levels = [
    { w: '20%',  bg: '#CE1126', text: 'Weak',      col: '#CE1126' },
    { w: '40%',  bg: '#E67E22', text: 'Fair',       col: '#E67E22' },
    { w: '60%',  bg: '#F1C40F', text: 'Good',       col: '#856404' },
    { w: '80%',  bg: '#27AE60', text: 'Strong',     col: '#1E8449' },
    { w: '100%', bg: '#006B3F', text: 'Very Strong', col: '#006B3F' },
  ];

  const lvl = levels[Math.min(score, 4)];
  fill.style.width      = lvl.w;
  fill.style.background = lvl.bg;
  label.textContent     = lvl.text;
  label.style.color     = lvl.col;
};


// ── doLogin ───────────────────────────────────────────────────
// Signs in with email + password (Firebase Auth).
// On success, redirects to dashboard or pending booking page.
window.doLogin = async function () {
  hideAlert('loginErr');

  const email = document.getElementById('lEmail').value.trim();
  const pass  = document.getElementById('lPass').value;

  // Validation
  if (!email) {
    showAlert('loginErr', 'Please enter your email address.');
    document.getElementById('lEmail').focus();
    return;
  }
  if (!pass) {
    showAlert('loginErr', 'Please enter your password.');
    document.getElementById('lPass').focus();
    return;
  }

  setLoading('loginBtn', 'loginSpinner', 'loginBtnText', true, 'LOG IN TO MY ACCOUNT');

  try {
    await signInWithEmailAndPassword(auth, email, pass);
    // onAuthStateChanged above handles the redirect

  } catch (err) {
    setLoading('loginBtn', 'loginSpinner', 'loginBtnText', false, 'LOG IN TO MY ACCOUNT');

    const msgs = {
      'auth/user-not-found':    'No account found with this email address. Please sign up.',
      'auth/wrong-password':    'Incorrect password. Please try again.',
      'auth/invalid-credential':'Email or password is incorrect. Please check and try again.',
      'auth/invalid-email':     'Please enter a valid email address.',
      'auth/too-many-requests': 'Too many failed attempts. Please wait a few minutes and try again.',
      'auth/user-disabled':     'This account has been disabled. Contact support.',
    };
    showAlert('loginErr', msgs[err.code] || `Login failed: ${err.message}`);
  }
};


// ── doSignup ──────────────────────────────────────────────────
// Creates a new Firebase Auth user.
// Saves full name, phone, email to Firestore 'users' collection.
// Redirects to home page on success.
window.doSignup = async function () {
  hideAlert('signupErr');
  hideAlert('signupOk');

  const first  = document.getElementById('sFirst').value.trim();
  const last   = document.getElementById('sLast').value.trim();
  const email  = document.getElementById('sEmail').value.trim();
  const phone  = document.getElementById('sPhone').value.trim();
  const pass   = document.getElementById('sPass').value;
  const pass2  = document.getElementById('sPass2').value;
  const tcOk   = document.getElementById('tcCheck').checked;

  // ── Validation ─────────────────────────────────────────────
  if (!first || !last) {
    showAlert('signupErr', 'Please enter your first and last name.');
    document.getElementById('sFirst').focus();
    return;
  }
  if (!email) {
    showAlert('signupErr', 'Please enter your email address.');
    document.getElementById('sEmail').focus();
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showAlert('signupErr', 'Please enter a valid email address (e.g. name@example.com).');
    document.getElementById('sEmail').focus();
    return;
  }
  if (!phone) {
    showAlert('signupErr', 'Please enter your phone number.');
    document.getElementById('sPhone').focus();
    return;
  }
  if (!pass || pass.length < 6) {
    showAlert('signupErr', 'Password must be at least 6 characters long.');
    document.getElementById('sPass').focus();
    return;
  }
  if (pass !== pass2) {
    showAlert('signupErr', 'Passwords do not match. Please re-enter your password.');
    document.getElementById('sPass2').focus();
    document.getElementById('sPass2').classList.add('error');
    return;
  }
  if (!tcOk) {
    showAlert('signupErr', 'Please agree to the Terms and Conditions to continue.');
    return;
  }

  setLoading('signupBtn', 'signupSpinner', 'signupBtnText', true, 'CREATE MY ACCOUNT');

  try {
    const fullName = `${first} ${last}`;

    // 1 — Create Firebase Auth user (stores email + password)
    const credential = await createUserWithEmailAndPassword(auth, email, pass);
    const user       = credential.user;

    // 2 — Save display name to Firebase Auth profile
    await updateProfile(user, { displayName: fullName });

    // 3 — Save extra details to Firestore 'users' collection
    //     This lets you look up a passenger's phone number, etc.
    await setDoc(doc(db, 'users', user.uid), {
      uid:         user.uid,
      firstName:   first,
      lastName:    last,
      fullName:    fullName,
      email:       email,
      phone:       phone,
      role:        'passenger',
      createdAt:   serverTimestamp(),
    });

    // Success
    showAlert('signupOk',
      `✅ Account created! Welcome, ${first}! Redirecting you to the home page...`);

    setLoading('signupBtn', 'signupSpinner', 'signupBtnText', false, 'CREATE MY ACCOUNT');
    document.getElementById('signupBtn').disabled = true;

    setTimeout(() => {
      window.location.href = 'index.html';
    }, 2000);

  } catch (err) {
    setLoading('signupBtn', 'signupSpinner', 'signupBtnText', false, 'CREATE MY ACCOUNT');

    const msgs = {
      'auth/email-already-in-use':
        'This email address is already registered. Please log in or use a different email.',
      'auth/invalid-email':
        'Please enter a valid email address.',
      'auth/weak-password':
        'Password is too weak. Please choose a stronger password (at least 6 characters).',
      'auth/operation-not-allowed':
        'Email/password accounts are not enabled. Please contact support.',
    };
    showAlert('signupErr', msgs[err.code] || `Signup failed: ${err.message}`);
  }
};


// ── sendReset ─────────────────────────────────────────────────
// Sends a password reset email via Firebase Auth.
window.sendReset = async function () {
  hideAlert('resetErr');
  hideAlert('resetOk');

  const email = document.getElementById('resetEmail').value.trim();

  if (!email) {
    showAlert('resetErr', 'Please enter your email address.');
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showAlert('resetOk',
      '✅ Reset link sent! Check your email inbox (and spam folder).');
  } catch (err) {
    const msgs = {
      'auth/user-not-found':  'No account found with this email address.',
      'auth/invalid-email':   'Please enter a valid email address.',
    };
    showAlert('resetErr', msgs[err.code] || 'Failed to send reset email. Please try again.');
  }
};