// ================================================================
// TASK 3: Cloud-Based Bus Pass System
// search.js — Resilient Route Search Logic
// ================================================================

import { db, auth } from './firebase.js';
import { collection, getDocs, query }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
import { onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";


// ── Helper: Normalize search text strings ───────────────────
// Converts inputs like "Accra (Circle)" or "   KUMASI  " into simple matching tokens.
function normalizeCityToken(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/[\(\)]/g, '') // Strip brackets
    .replace(/-+/g, ' ')   // Normalize dashes
    .trim()
    .split(/\s+/)[0];      // Extract primary keyword (e.g., "accra")
}


// ── Update navbar based on login state ───────────────────────
onAuthStateChanged(auth, (user) => {
  const authLink = document.getElementById('authLink');
  if (!authLink) return;
  
  if (user) {
    const rawName = user.displayName || sessionStorage.getItem('fallback_displayName');
    const cleanFirstName = rawName ? rawName.trim().split(' ')[0] : 'My Account';
    
    authLink.textContent = cleanFirstName;
    authLink.href        = 'dashboard.html';
  } else {
    authLink.textContent = 'Login';
    authLink.href        = 'login.html';
  }
});


// ── Set minimum date constraint to today ─────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const dateInput = document.getElementById('date');
  if (dateInput) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.min   = today;
    dateInput.value = today;
  }
});


// ── searchRoutes ──────────────────────────────────────────────
window.searchRoutes = async function () {
  const rawFrom = document.getElementById('from').value;
  const rawTo   = document.getElementById('to').value;
  const date    = document.getElementById('date').value;

  if (!rawFrom || !rawTo) {
    alert('Please select both a departure city and a destination terminal.');
    return;
  }
  if (rawFrom.trim() === rawTo.trim()) {
    alert('Departure and destination parameters cannot match.');
    return;
  }
  if (!date) {
    alert('Please choose your preferred travel timeline date.');
    return;
  }

  const routeList       = document.getElementById('routeList');
  const resultsSection = document.getElementById('resultsSection');
  const resultsTitle   = document.getElementById('resultsTitle');
  const featuresSection = document.getElementById('featuresSection');

  if (featuresSection) featuresSection.style.display = 'none';
  resultsSection.style.display  = 'block';
  resultsTitle.textContent      = `Available Buses: ${rawFrom} → ${rawTo}`;
  routeList.innerHTML           = '<div class="spinner">Searching terminal routes...</div>';

  try {
    const searchTokenFrom = normalizeCityToken(rawFrom);
    const searchTokenTo   = normalizeCityToken(rawTo);
    
    // Fetch all active routes to evaluate tokens locally
    const q = query(collection(db, 'routes'));
    const snap = await getDocs(q);

    if (snap.empty) {
      renderNoResults(routeList);
      return;
    }

    const matches = [];
    
    snap.forEach(doc => {
      const data = doc.data();
      if (normalizeCityToken(data.from) === searchTokenFrom && 
          normalizeCityToken(data.to) === searchTokenTo) {
        matches.push({ id: doc.id, ...data });
      }
    });

    if (matches.length === 0) {
      renderNoResults(routeList);
      return;
    }

    // Render valid matches
    routeList.innerHTML = '';
    matches.forEach(r => {
      const noSeats = r.seatsAvailable <= 0;
      const card = document.createElement('div');
      card.className = 'route-card';

      card.innerHTML = `
        <div class="route-info">
          <h3>${r.from} &rarr; ${r.to}</h3>
          <p><strong>Departs:</strong> ${r.departureTime} &nbsp;·&nbsp; <strong>Arrives:</strong> ${r.arrivalTime}</p>
          <p> <strong>Operator:</strong> ${r.busCompany}</p>
          <p> <strong>Seats available:</strong>
            <span style="color:${noSeats ? '#C0392B' : '#1E8449'}; font-weight:600">
              ${noSeats ? 'SOLD OUT' : r.seatsAvailable}
            </span>
          </p>
        </div>
        <div class="route-right">
          <div class="price">GH₵ ${r.price}<span>per seat</span></div>
          <button
            class="btn-book"
            onclick="bookRoute('${r.id}', '${date}')"
            ${noSeats ? 'disabled style="background:#BFC9CA;cursor:not-allowed"' : ''}
          >
            ${noSeats ? 'Sold Out' : 'Book Now'}
          </button>
        </div>
      `;
      routeList.appendChild(card);
    });

  } catch (err) {
    console.error('Firestore query pipeline error:', err);
    routeList.innerHTML =
      '<p style="color:red;text-align:center;padding:30px">Failed to load route network registries. Please try again.</p>';
  }
};

function renderNoResults(container) {
  container.innerHTML = `
    <div class="no-results">
      <p>No transport vehicles found matching your exact itinerary criteria.</p>
      <small>Try selecting broad standard station terminal hubs.</small>
    </div>`;
}

// ── bookRoute ─────────────────────────────────────────────────
window.bookRoute = function (routeId, date) {
  if (!auth.currentUser) {
    sessionStorage.setItem('pendingRouteId', routeId);
    sessionStorage.setItem('pendingDate',    date);
    window.location.href = 'login.html';
    return;
  }
  sessionStorage.setItem('routeId', routeId);
  sessionStorage.setItem('date',    date);
  window.location.href = 'booking.html';
};