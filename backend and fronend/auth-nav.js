// ================================================================
// auth-nav.js — Shared Navbar Auth State
// Include this on EVERY page that has a navbar.
// It updates the LOG IN / SIGN UP buttons based on login state.
// ================================================================

import { auth } from './firebase.js';
import { onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";

onAuthStateChanged(auth, (user) => {
  const authLink   = document.getElementById('authLink');
  const signupLink = document.getElementById('signupLink');

  if (!authLink) return;

  if (user) {
    // Show the user's name and a logout button
    authLink.textContent = user.displayName
      ? `Hi, ${user.displayName.split(' ')[0]}`
      : 'My Account';
    authLink.href = 'dashboard.html';

    if (signupLink) {
      signupLink.textContent = 'Log Out';
      signupLink.href        = '#';
      signupLink.onclick = async (e) => {
        e.preventDefault();
        await signOut(auth);
        window.location.href = 'index.html';
      };
    }
  } else {
    authLink.textContent = 'LOG IN';
    authLink.href        = 'login.html';
    if (signupLink) {
      signupLink.textContent = 'SIGN UP';
      signupLink.href        = 'login.html';
      signupLink.onclick     = null;
    }
  }
});