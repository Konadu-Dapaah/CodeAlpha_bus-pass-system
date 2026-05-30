// ================================================================
// find-buses.js — Find Buses Logic
// ================================================================

import { db, auth } from './firebase.js';
import {
  collection, getDocs, query, where,
  addDoc, doc, getDoc, updateDoc,
  increment, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
import { onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";

let currentUser  = null;
let allBuses     = [];
let selectedBus  = null;
let selectedDate = '';
let payMethod    = 'momo';

// ── Auth ──────────────────────────────────────────────────────
onAuthStateChanged(auth, u => { currentUser = u; });

// ── On load: read URL params and auto-search ──────────────────
document.addEventListener('DOMContentLoaded', () => {
  const p    = new URLSearchParams(window.location.search);
  const from = p.get('from'), to = p.get('to'), date = p.get('date');

  const today = new Date().toISOString().split('T')[0];
  document.getElementById('tDate').min   = today;
  document.getElementById('tDate').value = date || today;

  if (from) {
    const sel = document.getElementById('from');
    for (const opt of sel.options) if (opt.value === from) { sel.value = from; break; }
  }
  if (to) {
    const sel = document.getElementById('to');
    for (const opt of sel.options) if (opt.value === to) { sel.value = to; break; }
  }

  // Auto-trigger search if params exist
  if (from && to) doSearch();
});

// ── Swap ──────────────────────────────────────────────────────
window.swap = () => {
  const f = document.getElementById('from'), t = document.getElementById('to');
  const tmp = f.value; f.value = t.value; t.value = tmp;
};

// ── doSearch ──────────────────────────────────────────────────
window.doSearch = async function () {
  const from = document.getElementById('from').value;
  const to   = document.getElementById('to').value;
  const date = document.getElementById('tDate').value;

  if (!from || !to) { alert('Please select departure and destination cities.'); return; }
  if (from === to)  { alert('Departure and destination cannot be the same.'); return; }
  if (!date)        { alert('Please select a travel date.'); return; }

  selectedDate = date;

  const wrap = document.getElementById('resultsWrap');
  const list = document.getElementById('busList');
  wrap.style.display = 'block';
  list.innerHTML = '<div class="spinner">Searching for buses...</div>';
  document.getElementById('rTitle').textContent = `Buses: ${from} → ${to}`;

  try {
    const snap = await getDocs(query(
      collection(db, 'routes'),
      where('from', '==', from),
      where('to',   '==', to)
    ));

    allBuses = [];
    snap.forEach(d => allBuses.push({ id: d.id, date, ...d.data() }));

    if (!allBuses.length) {
      list.innerHTML = `<div class="no-results"><div class="no-icon">🚫</div>
        <p>No buses found for <strong>${from} → ${to}</strong>.</p>
        <p style="font-size:13px;color:#aaa;margin-top:6px">Try different cities or a different date.</p></div>`;
      document.getElementById('rCount').textContent = '0 buses found';
      return;
    }

    renderBuses(allBuses);
  } catch (err) {
    console.error(err);
    list.innerHTML = '<p style="color:red;text-align:center;padding:30px">Error loading buses. Please check your Firebase config and try again.</p>';
  }
};

// ── renderBuses ───────────────────────────────────────────────
function renderBuses(buses) {
  const list = document.getElementById('busList');
  const disc = document.getElementById('disc').checked;
  list.innerHTML = '';

  document.getElementById('rCount').textContent =
    `${buses.length} bus${buses.length !== 1 ? 'es' : ''} found`;

  buses.forEach(b => {
    const noSeats  = b.seatsAvailable <= 0;
    const lowSeats = !noSeats && b.seatsAvailable <= 5;
    const price    = disc ? Math.round(b.price * 0.9) : b.price;
    const dur      = calcDur(b.departureTime, b.arrivalTime);
    const sClass   = noSeats ? 'sp-out' : lowSeats ? 'sp-low' : 'sp-ok';
    const sText    = noSeats ? 'Sold Out' : lowSeats ? `⚠️ ${b.seatsAvailable} left` : `${b.seatsAvailable} seats available`;

    const card = document.createElement('div');
    card.className = 'bus-card';
    card.innerHTML = `
      <div class="bus-card-top">
        <span class="op-badge">${b.busCompany}</span>
        <div class="bus-times">
          <div class="tc"><div class="t">${b.departureTime}</div><div class="c">${b.from}</div></div>
          <div class="arrow-wrap">
            <div class="arrow-line"></div>
            <div class="dur">${dur}</div>
          </div>
          <div class="tc"><div class="t">${b.arrivalTime}</div><div class="c">${b.to}</div></div>
        </div>
        <div class="price-wrap">
          <div class="p-main">GH₵ ${price}</div>
          <div class="p-sub">per seat</div>
          ${disc ? '<div class="p-disc">🎓 10% discount</div>' : ''}
          <button class="btn-sel" onclick="openModal('${b.id}')" ${noSeats ? 'disabled' : ''}>
            ${noSeats ? 'SOLD OUT' : 'SELECT THIS BUS'}
          </button>
        </div>
      </div>
      <div class="bus-foot">
        <div style="display:flex;align-items:center;gap:10px">
          <span class="sp ${sClass}">${sText}</span>
          <span style="font-size:12px;color:#888">📅 ${b.date}</span>
        </div>
        <div class="am"><span>❄️ A/C</span><span>🎒 Luggage</span><span>💳 Pay on Arrival OK</span></div>
      </div>`;
    list.appendChild(card);
  });
}

// ── Sort ──────────────────────────────────────────────────────
window.sortResults = function (by) {
  const s = [...allBuses];
  if (by === 'price') s.sort((a,b) => a.price - b.price);
  if (by === 'time')  s.sort((a,b) => a.departureTime.localeCompare(b.departureTime));
  if (by === 'seats') s.sort((a,b) => b.seatsAvailable - a.seatsAvailable);
  renderBuses(s);
};

// ── openModal ─────────────────────────────────────────────────
window.openModal = async function (busId) {
  if (!currentUser) {
    sessionStorage.setItem('pendingRouteId', busId);
    sessionStorage.setItem('pendingDate', selectedDate);
    window.location.href = 'login.html';
    return;
  }

  const snap = await getDoc(doc(db, 'routes', busId));
  if (!snap.exists()) { alert('Bus no longer available.'); return; }
  selectedBus = { id: snap.id, date: selectedDate, ...snap.data() };

  document.getElementById('mRoute').innerHTML = `
    <h3>🚌 ${selectedBus.from} → ${selectedBus.to}</h3>
    <p>📅 <strong>Date:</strong> ${selectedDate}</p>
    <p>🕐 <strong>Departs:</strong> ${selectedBus.departureTime} · <strong>Arrives:</strong> ${selectedBus.arrivalTime}</p>
    <p>🏢 <strong>Operator:</strong> ${selectedBus.busCompany}</p>
    <p style="font-size:15px;font-weight:700;color:var(--green);margin-top:8px">GH₵ ${selectedBus.price} per seat</p>`;

  if (currentUser.displayName) document.getElementById('mName').value  = currentUser.displayName;
  if (currentUser.email)       document.getElementById('mEmail').value = currentUser.email;
  document.getElementById('mSeats').value = '1';
  updateTotal();
  setPay('momo');

  // Reset views
  document.getElementById('bookingView').style.display = 'block';
  document.getElementById('successView').style.display = 'none';
  document.getElementById('mErr').style.display = 'none';
  document.getElementById('confirmBtn').disabled = false;
  document.getElementById('confirmBtn').textContent = 'CONFIRM BOOKING';

  document.getElementById('overlay').classList.add('show');
};

// ── Payment selection ─────────────────────────────────────────
window.setPay = function (method) {
  payMethod = method;
  document.querySelectorAll('.pay-opt').forEach(el => el.classList.remove('active'));
  const map = { momo:'momo', card:'card', arrival:'arrival' };
  const labels = ['momo','card','arrival'];
  const idx = labels.indexOf(method);
  if (idx >= 0) document.querySelectorAll('.pay-opt')[idx].classList.add('active');
  document.querySelectorAll('.pay-opt input[type=radio]')[idx]?.click?.();
  document.getElementById('arrNotice').style.display = method === 'arrival' ? 'block' : 'none';
  const btns = {
    momo:    'CONFIRM & PAY WITH MOMO',
    card:    'CONFIRM & PAY WITH CARD',
    arrival: 'RESERVE SEAT (PAY AT TERMINAL)'
  };
  document.getElementById('confirmBtn').textContent = btns[method] || 'CONFIRM BOOKING';
};

// ── Update total ──────────────────────────────────────────────
window.updateTotal = function () {
  if (!selectedBus) return;
  const seats = parseInt(document.getElementById('mSeats').value);
  const disc  = document.getElementById('disc').checked;
  const price = disc ? Math.round(selectedBus.price * 0.9) : selectedBus.price;
  document.getElementById('mTotal').textContent = `GH₵ ${price * seats}`;
};

// ── Close modal ───────────────────────────────────────────────
window.closeModal = function (e) {
  if (!e || e.target === document.getElementById('overlay'))
    document.getElementById('overlay').classList.remove('show');
};

// ── Confirm booking ───────────────────────────────────────────
window.confirmBooking = async function () {
  const name  = document.getElementById('mName').value.trim();
  const phone = document.getElementById('mPhone').value.trim();
  const email = document.getElementById('mEmail').value.trim();
  const seats = parseInt(document.getElementById('mSeats').value);
  const disc  = document.getElementById('disc').checked;
  const errEl = document.getElementById('mErr');

  errEl.style.display = 'none';

  if (!name)                    { showErr('Please enter the passenger name.');          return; }
  if (!phone)                   { showErr('Please enter a phone number.');              return; }
  if (!email || !email.includes('@')) { showErr('Please enter a valid email address.'); return; }

  // Live seat check
  try {
    const fresh = await getDoc(doc(db, 'routes', selectedBus.id));
    if (fresh.data().seatsAvailable < seats) {
      showErr(`Only ${fresh.data().seatsAvailable} seat(s) left. Please reduce your selection.`);
      return;
    }
  } catch { showErr('Could not verify availability. Please try again.'); return; }

  const price  = disc ? Math.round(selectedBus.price * 0.9) : selectedBus.price;
  const total  = price * seats;
  const tid    = 'GP-' + Date.now().toString(36).toUpperCase() + '-' +
                 Math.random().toString(36).substr(2,4).toUpperCase();

  document.getElementById('confirmBtn').disabled = true;
  document.getElementById('confirmBtn').textContent = 'Processing...';

  try {
    await addDoc(collection(db, 'bookings'), {
      ticketId: tid,
      userId: currentUser.uid, userEmail: currentUser.email,
      passengerName: name, passengerPhone: phone, passengerEmail: email,
      routeId: selectedBus.id,
      from: selectedBus.from, to: selectedBus.to,
      departureTime: selectedBus.departureTime, arrivalTime: selectedBus.arrivalTime,
      busCompany: selectedBus.busCompany,
      travelDate: selectedDate,
      numSeats: seats, pricePerSeat: price, totalAmount: total,
      paymentMethod: payMethod,
      paymentStatus: payMethod === 'arrival' ? 'pending_arrival' : 'paid',
      studentDiscount: disc,
      status: 'confirmed',
      bookedAt: serverTimestamp()
    });

    await updateDoc(doc(db, 'routes', selectedBus.id), {
      seatsAvailable: increment(-seats)
    });

    // Show success
    document.getElementById('sTid').textContent = tid;
    document.getElementById('sRoute').textContent =
      `${name} · ${seats} seat${seats>1?'s':''} · ${selectedBus.from} → ${selectedBus.to} · ${selectedDate}`;

    const msgs = {
      momo:    '✅ Mobile Money payment confirmed. Your e-ticket is in your dashboard.',
      card:    '✅ Card payment confirmed. Your e-ticket is in your dashboard.',
      arrival: `🏛️ Seat reserved. Pay GH₵ ${total} cash at the terminal before boarding. Reservation held for 2 hours.`
    };
    document.getElementById('sPayMsg').textContent = msgs[payMethod];
    document.getElementById('bookingView').style.display = 'none';
    document.getElementById('successView').style.display = 'block';

  } catch (err) {
    console.error(err);
    document.getElementById('confirmBtn').disabled = false;
    document.getElementById('confirmBtn').textContent = 'CONFIRM BOOKING';
    showErr('Booking failed. Please try again.');
  }
};

function showErr(msg) {
  const el = document.getElementById('mErr');
  el.textContent = '⚠️ ' + msg;
  el.style.display = 'block';
}

function calcDur(dep, arr) {
  try {
    const m = s => {
      const [t,p] = s.split(' '); let [h,min] = t.split(':').map(Number);
      if (p==='PM'&&h!==12) h+=12; if (p==='AM'&&h===12) h=0;
      return h*60+min;
    };
    const d = ((m(arr)-m(dep))+1440)%1440;
    return `${Math.floor(d/60)}h${d%60>0?' '+d%60+'m':''}`;
  } catch { return '—'; }
}

window.toggleChat = function () {
  const w = document.getElementById('chatWindow');
  w.style.display = w.style.display === 'block' ? 'none' : 'block';
};