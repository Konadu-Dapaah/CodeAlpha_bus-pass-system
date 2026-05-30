// ================================================================
// TASK 3: Cloud-Based Bus Pass System
// booking.js — Thread-Safe Booking Logic
// ================================================================

import { db, auth } from './firebase.js';
import {
  doc, collection, runTransaction, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
import { onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";


let selectedRoute = null;  // holds route data loaded from Firestore
let currentUser   = null;  // holds the logged-in Firebase user


// ── generateTicketId ─────────────────────────────────────────
// Unique Ticket generator pattern: GP-[BASE36_TIMESTAMP]-[RANDOM]
function generateTicketId() {
  const ts   = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substr(2, 4).toUpperCase();
  return `GP-${ts}-${rand}`;
}


// ── updateTotal ──────────────────────────────────────────────
window.updateTotal = function () {
  if (!selectedRoute) return;
  const seats = parseInt(document.getElementById('numSeats').value) || 1;
  const total = selectedRoute.price * seats;
  document.getElementById('totalAmt').textContent = `GH₵ ${total}`;
};


// ── Page load tracking execution pipeline ────────────────────
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = 'login.html';
    return;
  }
  currentUser = user;

  const routeId    = sessionStorage.getItem('routeId');
  const travelDate = sessionStorage.getItem('date');

  if (!routeId || !travelDate) {
    window.location.href = 'index.html';
    return;
  }

  try {
    // Dynamic single-pass validation check
    const routeRef  = doc(db, 'routes', routeId);
    const routeSnap = await fetchRouteData(routeRef);

    if (!routeSnap.exists()) {
      document.getElementById('routeSummary').innerHTML =
        '<p style="color:red">Selected transit route is no longer available.</p>';
      return;
    }

    selectedRoute = { id: routeSnap.id, ...routeSnap.data() };

    // ── Render structural route view layout context ───────────
    document.getElementById('routeSummary').innerHTML = `
      <h3> ${selectedRoute.from} &rarr; ${selectedRoute.to}</h3>
      <p> <strong>Travel Date:</strong> ${travelDate}</p>
      <p> <strong>Departs:</strong> ${selectedRoute.departureTime}
         &nbsp;&middot;&nbsp;
         <strong>Arrives:</strong> ${selectedRoute.arrivalTime}</p>
      <p> <strong>Operator:</strong> ${selectedRoute.busCompany}</p>
      <p><strong>Seats available:</strong> <span id="displaySeats">${selectedRoute.seatsAvailable}</span></p>
      <p style="margin-top:12px;font-size:16px;font-weight:600;color:#1B4F72">
        GH₵ ${selectedRoute.price} per seat
      </p>
    `;

    if (user.displayName) document.getElementById('pName').value  = user.displayName;
    if (user.email)       document.getElementById('pEmail').value = user.email;

    updateTotal();

  } catch (err) {
    console.error('Error parsing selected route target context:', err);
    document.getElementById('routeSummary').innerHTML =
      '<p style="color:red">Failed to balance target collection paths.</p>';
  }
});

// Helper configuration layout wrapper logic
async function fetchRouteData(ref) {
  // Direct import proxy bypass wrapper target logic pattern
  const { getDoc } = await import("https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js");
  return await getDoc(ref);
}


// ── confirmBooking ───────────────────────────────────────────
// Uses a clean Firestore Transaction to prevent race-condition overbookings.
window.confirmBooking = async function () {
  const name   = document.getElementById('pName').value.trim();
  const phone  = document.getElementById('pPhone').value.trim();
  const email  = document.getElementById('pEmail').value.trim();
  const seats  = parseInt(document.getElementById('numSeats').value) || 0;
  const errDiv = document.getElementById('bookErr');
  const btn    = document.getElementById('confirmBtn');
  const date   = sessionStorage.getItem('date');

  errDiv.textContent = '';

  if (!name)  { errDiv.textContent = 'Please enter passenger full name.'; return; }
  if (!phone) { errDiv.textContent = 'Please enter a telephone contact phone string.'; return; }
  if (!email || !email.includes('@')) { errDiv.textContent = 'Please verify address configuration logic.'; return; }
  if (seats <= 0) { errDiv.textContent = 'Please reserve at least 1 seat.'; return; }

  const ticketId    = generateTicketId();
  const totalAmount = selectedRoute.price * seats;

  btn.disabled    = true;
  btn.textContent = 'Securing Seats...';

  // Define target relative document routes references
  const routeRef   = doc(db, 'routes', selectedRoute.id);
  const bookingRef = doc(collection(db, 'bookings')); // Generates document reference configuration context ahead of time

  try {
    // RUN ATOMIC TRANSACTION (Guarantees isolation level consistency)
    await runTransaction(db, async (transaction) => {
      const sfDoc = await transaction.get(routeRef);
      if (!sfDoc.exists()) {
        throw "Route configuration vanished from index registries.";
      }

      const freshSeatsAvailable = sfDoc.data().seatsAvailable;

      // Real-time isolation validation check inside the transaction
      if (freshSeatsAvailable < seats) {
        throw `Overbooked: Only ${freshSeatsAvailable} slots remaining.`;
      }

      // Write 1: Decrement remaining allocation capacity
      transaction.update(routeRef, { 
        seatsAvailable: freshSeatsAvailable - seats 
      });

      // Write 2: Commit verified customer ledger record mapping context
      transaction.set(bookingRef, {
        ticketId,
        userId:         currentUser.uid,
        userEmail:      currentUser.email,
        passengerName:  name,
        passengerPhone: phone,
        passengerEmail: email,
        routeId:        selectedRoute.id,
        from:           selectedRoute.from,
        to:             selectedRoute.to,
        departureTime:  selectedRoute.departureTime,
        arrivalTime:    selectedRoute.arrivalTime,
        busCompany:     selectedRoute.busCompany,
        travelDate:     date,
        numSeats:       seats,
        pricePerSeat:   selectedRoute.price,
        totalAmount,
        status:         'confirmed',
        bookedAt:       serverTimestamp()
      });
    });

    // Transaction completed successfully across both documents
    sessionStorage.removeItem('routeId');
    sessionStorage.removeItem('date');

    alert(
      `🎉 Booking Confirmed Successfully!\n\n` +
      `Ticket ID: ${ticketId}\n` +
      `Route: ${selectedRoute.from} → ${selectedRoute.to}\n` +
      `Seats: ${seats}\n` +
      `Total Paid: GH₵ ${totalAmount}\n\n` +
      `Your e-ticket has been generated and pushed to your dashboard.`
    );

    window.location.href = 'dashboard.html';

  } catch (err) {
    console.error('Transaction reservation validation abort pipeline event:', err);
    btn.disabled    = false;
    btn.textContent = 'Confirm Booking & Pay';
    
    if (typeof err === 'string' && err.startsWith('Overbooked:')) {
      errDiv.textContent = `Seat allocation mismatch: ${err.split(':')[1]}. Please adjust quantities.`;
    } else {
      errDiv.textContent = 'Booking process failure. Network collision detected, please retry.';
    }
  }
};