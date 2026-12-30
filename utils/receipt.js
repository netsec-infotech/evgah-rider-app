const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const PLACEHOLDERS = new Set(['', '—', '-', 'EV-DEFAULT', 'N/A', 'null', 'undefined']);
const clean = (v) => {
  const s = v == null ? '' : String(v).trim();
  return PLACEHOLDERS.has(s) ? '' : s;
};

export function money(value) {
  const n = num(value);
  const abs = Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < 0 ? '−' : ''}₹${abs}`;
}

function legacyLineItems(d) {
  const category = d.receipt_category;
  const rows = [];
  const add = (label, amount, always = false) => {
    const n = num(amount);
    if (always || n !== 0) rows.push({ label, amount: n });
  };
  if (category === 'batteryswap') {
    add('Battery swap fee', d.swap_fee ?? d.total, true);
    return rows;
  }
  if (category === 'extend') {
    add('Extension charge', d.extension_charges || d.total, true);
    add('Coupon discount', -num(d.coupon_discount));
    add('Security deposit', d.deposit);
    return rows;
  }
  if (category === 'exchange') {
    add('Vehicle exchange charge', d.exchange_charges, true);
    return rows;
  }
  add(d.plan ? `Rental (${d.plan})` : 'Rental', d.fare, true);
  add('Additional time', d.additional_time_charges);
  add('Extension', d.extension_charges);
  add('Late return penalty', d.late_return_penalty);
  add('Exchange charges', d.exchange_charges);
  add('Delivery', d.delivery_charge);
  add('Discount', -num(d.discount));
  add('Coupon discount', -num(d.coupon_discount));
  add('Tax', d.tax);
  add('Security deposit', d.deposit);
  return rows;
}

export function normalizeReceipt(d) {
  if (!d || typeof d !== 'object') throw new Error('Receipt data is unavailable.');
  const items = Array.isArray(d.line_items) && d.line_items.length
    ? d.line_items.map((i) => ({ label: String(i.label || ''), amount: num(i.amount), display: i.display ? String(i.display) : '' }))
    : legacyLineItems(d);
  return {
    number: clean(d.receipt_number) || clean(d.invoice_no),
    kind: clean(d.receipt_kind) || 'Payment receipt',
    date: d.date || null,
    rideId: clean(d.ride_id),
    riderId: clean(d.rider_id),
    customer: clean(d.customer_name),
    mobile: clean(d.mobile),
    vehicle: clean(d.vehicle_model),
    vehicleNumber: clean(d.vehicle_number),
    plan: clean(d.plan),
    zone: clean(d.pickup_zone),
    pickupTime: d.pickup_time || null,
    dropTime: d.drop_time || null,
    duration: clean(d.duration_label),
    items,
    total: num(d.total),
    paid: d.amount_paid == null ? null : num(d.amount_paid),
    outstanding: num(d.outstanding_amount),
    paymentMode: clean(d.payment_mode),
    paymentStatus: clean(d.payment_status),
    transactionId: clean(d.tx_id || d.transaction_id),
  };
}

export function receiptFileName(id) {
  const safe = String(id || 'receipt').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60);
  return `Evegah-Receipt-${safe}.pdf`;
}

export function isPdf(bytes) {
  return Boolean(bytes && bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46);
}

// Removes scripts and on-screen actions from the backend HTML receipt before printing.
export function printableReceiptHtml(html) {
  const out = String(html || '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<link[^>]+fonts\.g[^>]*>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '');
  const style = '<style>.actions,#receipt-actions,button{display:none!important}</style>';
  return out.includes('</head>') ? out.replace('</head>', `${style}</head>`) : style + out;
}

export const RECEIPT_SOURCES = ['reservation', 'ride', 'booking', 'new_ride', 'extend', 'retain', 'renter', 'transaction', 'payment', 'payu', 'phonepe', 'icici', 'wallet', 'batteryswap'];

export function receiptPath(id, { source, download = false, json = false } = {}) {
  const params = [];
  if (json) params.push('format=json');
  if (RECEIPT_SOURCES.includes(source)) params.push(`source=${source}`);
  const base = `/receipts/${encodeURIComponent(String(id))}${download ? '/download' : ''}`;
  return params.length ? `${base}?${params.join('&')}` : base;
}

// Picks the most specific receipt reference available for a ride or booking.
export function rideReceiptRef(raw = {}, fallbackId) {
  const reservation = raw.reservation_id && !String(raw.reservation_id).startsWith('RIDE_') ? raw.reservation_id : null;
  if (reservation) return { id: String(reservation), source: 'reservation' };
  if (raw.ride_id) return { id: String(raw.ride_id), source: 'renter' };
  if (String(raw.reservation_id || '').startsWith('RIDE_') && raw.id != null) return { id: String(raw.id), source: 'renter' };
  if (raw.transaction_id) return { id: String(raw.transaction_id), source: 'transaction' };
  if (fallbackId) return { id: String(fallbackId), source: 'reservation' };
  return null;
}
