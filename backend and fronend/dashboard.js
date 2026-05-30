// ================================================================
// TASK 3: Cloud-Based Bus Pass System
// dashboard.js — Safe Array Ticket Logic
// ================================================================

import { db, auth } from './firebase.js';
import { collection, query, where, getDocs }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
import { onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";


// ── Auth guard + load tickets ─────────────────────────────────
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  const nameEl = document.getElementById('userName');
  if (nameEl) {
    const rawDisplayName = user.displayName || sessionStorage.getItem('fallback_displayName');
    const dynamicGreetingName = rawDisplayName ? rawDisplayName.trim().split(' ')[0] : user.email;
    
    nameEl.textContent = `Hi, ${dynamicGreetingName}  ·`;
    nameEl.style.fontSize = '13px';
  }

  await loadTickets(user.uid);
});


// ── loadTickets ───────────────────────────────────────────────
async function loadTickets(userId) {
  const listEl = document.getElementById('ticketsList');

  try {
    const q = query(
      collection(db, 'bookings'),
      where('userId', '==', userId)
    );
    const snap = await getDocs(q);

    if (snap.empty) {
      listEl.innerHTML = `
        <div class="empty-state">
          <p>You have no tickets yet.</p>
          <small>Your booked passes will appear right here.</small>
          <a href="index.html">Search for a bus route</a>
        </div>`;
      return;
    }

    const bookings = [];
    snap.forEach(d => bookings.push({ id: d.id, ...d.data() }));
    
    // Protected sorting layer: Evaluates milliseconds safely if serverTimestamp is pending flight checks
    bookings.sort((a, b) => {
      const ta = (a.bookedAt && typeof a.bookedAt === 'object' && 'seconds' in a.bookedAt) ? a.bookedAt.seconds : (a.bookedAt ? new Date(a.bookedAt).getTime() / 1000 : 0);
      const tb = (b.bookedAt && typeof b.bookedAt === 'object' && 'seconds' in b.bookedAt) ? b.bookedAt.seconds : (b.bookedAt ? new Date(b.bookedAt).getTime() / 1000 : 0);
      return tb - ta;
    });

    listEl.innerHTML = '';

    bookings.forEach(t => {
      let bookedDate = 'Processing...';
      
      if (t.bookedAt) {
        if (t.bookedAt.seconds) {
          bookedDate = new Date(t.bookedAt.seconds * 1000)
            .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        } else {
          bookedDate = new Date(t.bookedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        }
      }

      const card = document.createElement('div');
      card.className = 'ticket-card';

      card.innerHTML = `
        <div class="ticket-top">
          <h3> ${t.from} &rarr; ${t.to}</h3>
          <span class="badge">✓ ${t.status || 'Confirmed'}</span>
        </div>

        <div class="ticket-grid">
          <p> <strong>Travel Date</strong><br>${t.travelDate}</p>
          <p> <strong>Departure</strong><br>${t.departureTime}</p>
          <p> <strong>Arrival</strong><br>${t.arrivalTime}</p>
          <p> <strong>Operator</strong><br>${t.busCompany}</p>
          <p> <strong>Passenger</strong><br>${t.passengerName}</p>
          <p> <strong>Phone</strong><br>${t.passengerPhone}</p>
          <p> <strong>Seats</strong><br>${t.numSeats}</p>
          <p> <strong>Booked On</strong><br>${bookedDate}</p>
        </div>

        <div class="ticket-foot">
          <code class="ticket-id">${t.ticketId}</code>
          <span class="ticket-amount">GH₵ ${t.totalAmount}</span>
        </div>
      `;

      listEl.appendChild(card);
    });

  } catch (err) {
    console.error('Dashboard template processing fault:', err);
    listEl.innerHTML =
      '<p style="color:red;text-align:center;padding:40px">Error loading tickets dashboard. Please refresh the page.</p>';
  }
}


// ── logout ────────────────────────────────────────────────────
window.logout = async function () {
  try {
    await signOut(auth);
    window.location.href = 'login.html';
  } catch (err) {
    console.error('Logout script runtime exception:', err);
  }
};