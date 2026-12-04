const token = localStorage.getItem('i4w_admin_token');
if (!token) window.location.href = 'login.html';

document.getElementById('adminName').textContent = localStorage.getItem('i4w_admin_name') || 'Owner';
if (localStorage.getItem('i4w_admin_is_demo')) {
  document.getElementById('demoBanner').style.display = 'block';
}

function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

async function api(path, opts = {}) {
  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers: authHeaders() });
  if (res.status === 401) {
    localStorage.removeItem('i4w_admin_token');
    window.location.href = 'login.html';
    throw new Error('Unauthorized');
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// --- Tabs ---
const TAB_TITLES = { inventory: 'Manage Inventory', leads: 'Sell-Car Leads', testdrives: 'Test Drives', messages: 'Contact Messages', insurance: 'Insurance Requests', pricing: 'Valuation Pricing', variants: 'Variant Pricing', recalibration: 'Recalibration Report', account: 'Account' };
const TAB_SUBS = {
  inventory: 'Live overview of your listings, leads and pricing',
  leads: 'New sell-car submissions arrive here automatically — no refresh needed',
  testdrives: 'Test drive requests from buyers browsing your inventory',
  messages: 'Messages submitted through the Contact Us page',
  insurance: 'Insurance quote requests submitted through the Insurance page',
  pricing: 'Override any model\'s starting valuation price instantly',
  variants: 'Correct any specific variant\'s on-road price shown to customers',
  recalibration: 'Built from real sold prices you\'ve logged against each lead',
  account: 'Manage your admin login',
};
document.querySelectorAll('.nav-link').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.nav-link').forEach((l) => l.classList.remove('active'));
    link.classList.add('active');
    const tab = link.dataset.tab;
    ['inventory', 'leads', 'testdrives', 'messages', 'insurance', 'pricing', 'variants', 'recalibration', 'account'].forEach((t) => {
      document.getElementById(`tab-${t}`).style.display = t === tab ? 'block' : 'none';
    });
    document.getElementById('pageTitle').textContent = TAB_TITLES[tab];
    document.getElementById('pageSub').innerHTML = `<span class="live-dot"></span>${TAB_SUBS[tab] || ''}`;
    if (tab === 'pricing') loadPricing();
    if (tab === 'variants') loadVariantPricing();
    if (tab === 'testdrives') loadTestDrives();
    if (tab === 'messages') loadMessages();
    if (tab === 'insurance') loadInsuranceRequests();
    if (tab === 'recalibration') loadRecalibration();
    if (tab === 'leads') loadLeads();
  });
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('i4w_admin_token');
  window.location.href = 'login.html';
});

// --- Inventory ---
async function loadCars() {
  const cars = await api('/cars/mine/all').catch(() => []);
  renderCars(cars);
}

function renderCars(cars) {
  document.getElementById('statCars').textContent = cars.length;
  document.getElementById('statSold').textContent = cars.filter((c) => c.status === 'sold').length;

  const tbody = document.getElementById('carsTableBody');
  tbody.innerHTML = cars.map((c) => `
    <tr data-id="${c._id}">
      <td>${c.name}</td>
      <td><input type="number" class="edit-price" value="${c.price}"></td>
      <td><input type="number" class="edit-emi" value="${c.emi}"></td>
      <td>${c.km.toLocaleString('en-IN')}</td>
      <td>
        <select class="edit-status">
          <option value="available" ${c.status === 'available' ? 'selected' : ''}>Available</option>
          <option value="sold" ${c.status === 'sold' ? 'selected' : ''}>Sold</option>
          <option value="hidden" ${c.status === 'hidden' ? 'selected' : ''}>Hidden</option>
        </select>
      </td>
      <td style="white-space:nowrap;">
        <button class="btn-sm btn-save" data-action="save">Save</button>
        <button class="btn-sm btn-del" data-action="delete">Delete</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="6" style="color:var(--slate-light);">No cars yet. Add one above.</td></tr>';

  tbody.querySelectorAll('button[data-action="save"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      const id = row.dataset.id;
      const price = +row.querySelector('.edit-price').value;
      const emi = +row.querySelector('.edit-emi').value;
      const status = row.querySelector('.edit-status').value;
      await api(`/cars/${id}`, { method: 'PUT', body: JSON.stringify({ price, emi, status }) });
      loadCars();
    });
  });
  tbody.querySelectorAll('button[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      if (!confirm('Delete this listing?')) return;
      await api(`/cars/${row.dataset.id}`, { method: 'DELETE' });
      loadCars();
    });
  });
}

// --- Add-car chip inputs (feature tags + extra photos) ---
let newCarPhotos = [];
let newCarFeatures = [];

function renderChips(containerId, items, onRemove) {
  const container = document.getElementById(containerId);
  container.innerHTML = items.map((item, i) => `
    <span class="chip-tag" data-i="${i}" style="display:inline-flex;align-items:center;gap:6px;background:var(--bg-soft,#f1f4f9);border-radius:16px;padding:4px 10px;font-size:12px;">
      ${item} <button type="button" data-i="${i}" style="border:none;background:none;cursor:pointer;color:#c0392b;font-weight:700;">&times;</button>
    </span>
  `).join('');
  container.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => onRemove(+btn.dataset.i));
  });
}

function removePhotoChip(i) { newCarPhotos.splice(i, 1); renderChips('photoChips', newCarPhotos, removePhotoChip); }
function removeFeatureChip(i) { newCarFeatures.splice(i, 1); renderChips('featureChips', newCarFeatures, removeFeatureChip); }

document.getElementById('addPhotoBtn').addEventListener('click', () => {
  const input = document.getElementById('newPhotoExtra');
  if (!input.value.trim()) return;
  newCarPhotos.push(input.value.trim());
  input.value = '';
  renderChips('photoChips', newCarPhotos, removePhotoChip);
});

document.getElementById('addFeatureBtn').addEventListener('click', () => {
  const input = document.getElementById('newFeatureTag');
  if (!input.value.trim()) return;
  newCarFeatures.push(input.value.trim());
  input.value = '';
  renderChips('featureChips', newCarFeatures, removeFeatureChip);
});

document.getElementById('addCarBtn').addEventListener('click', async () => {
  const body = {
    name: document.getElementById('newName').value,
    brand: document.getElementById('newBrand').value,
    model: document.getElementById('newModel').value,
    bodyType: document.getElementById('newBodyType').value,
    fuel: document.getElementById('newFuel').value,
    transmission: document.getElementById('newTransmission').value,
    year: +document.getElementById('newYear').value,
    km: +document.getElementById('newKm').value,
    owners: +document.getElementById('newOwners').value || 1,
    city: document.getElementById('newCity').value,
    price: +document.getElementById('newPrice').value,
    emi: +document.getElementById('newEmi').value,
    photo: document.getElementById('newPhoto').value,
    photos: newCarPhotos,
    features: newCarFeatures,
    verified: document.getElementById('newVerified').checked,
    featured: document.getElementById('newFeatured').checked,
    description: document.getElementById('newDescription').value,
  };
  if (!body.name || !body.brand || !body.model || !body.year || !body.price) {
    alert('Please fill name, brand, model, year and price.');
    return;
  }
  await api('/cars', { method: 'POST', body: JSON.stringify(body) });
  ['newName','newBrand','newModel','newYear','newKm','newOwners','newCity','newPrice','newEmi','newPhoto','newPhotoExtra','newFeatureTag','newDescription'].forEach((id) => document.getElementById(id).value = '');
  document.getElementById('newVerified').checked = false;
  document.getElementById('newFeatured').checked = false;
  newCarPhotos = []; newCarFeatures = [];
  renderChips('photoChips', newCarPhotos, removePhotoChip);
  renderChips('featureChips', newCarFeatures, removeFeatureChip);
  loadCars();
});

// --- Leads ---
// Tracks lead IDs already shown this session so genuinely new ones (arrived
// since the last poll) can be flashed in instead of silently appearing.
const seenLeadIds = new Set();
let leadsFirstLoad = true;

async function loadLeads() {
  const leads = await api('/leads').catch(() => []);
  document.getElementById('statLeads').textContent = leads.length;
  document.getElementById('statNewLeads').textContent = leads.filter((l) => l.status === 'new').length;

  const tbody = document.getElementById('leadsTableBody');
  tbody.innerHTML = leads.map((l) => `
    <tr data-id="${l._id}" class="${!leadsFirstLoad && !seenLeadIds.has(l._id) ? 'lead-row-new' : ''}">
      <td>${l.name}<br><span style="color:var(--slate-light);font-size:12px;">${l.phone}</span></td>
      <td>${l.brand} ${l.model}${l.variant ? ' ' + l.variant : ''} · ${l.year} · ${l.km.toLocaleString('en-IN')} km</td>
      <td>₹ ${l.valuation.toLocaleString('en-IN')}</td>
      <td style="white-space:nowrap;">
        <input type="number" class="actual-sold-price" placeholder="₹ actual" style="width:100px;" value="${l.actualSoldPrice || ''}">
        <button class="btn-sm btn-save" data-action="save-actual">Save</button>
        ${l.actualSoldPrice ? `<div style="font-size:11px;color:${Math.abs(l.actualSoldPrice - l.valuation) / l.actualSoldPrice <= 0.08 ? 'var(--green,#1a9c4a)' : '#c0392b'};margin-top:2px;">${(((l.actualSoldPrice - l.valuation) / l.actualSoldPrice) * 100).toFixed(1)}% off</div>` : ''}
      </td>
      <td>${l.loanEligibility ? `₹ ${l.loanEligibility.eligibleAmount.toLocaleString('en-IN')} @ ${l.loanEligibility.interestRate}%` : '—'}</td>
      <td style="white-space:nowrap;">
        <input type="number" class="elig-income" placeholder="Income ₹" style="width:90px;" value="${l.loanEligibility?.monthlyIncome || ''}">
        <button class="btn-sm btn-save" data-action="run-eligibility">Run</button>
      </td>
      <td>
        <select class="lead-status">
          <option value="new" ${l.status==='new'?'selected':''}>New</option>
          <option value="contacted" ${l.status==='contacted'?'selected':''}>Contacted</option>
          <option value="inspection_booked" ${l.status==='inspection_booked'?'selected':''}>Inspection Booked</option>
          <option value="closed" ${l.status==='closed'?'selected':''}>Closed</option>
          <option value="rejected" ${l.status==='rejected'?'selected':''}>Rejected</option>
        </select>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="7" style="color:var(--slate-light);">No leads yet.</td></tr>';

  leads.forEach((l) => seenLeadIds.add(l._id));
  leadsFirstLoad = false;

  tbody.querySelectorAll('.lead-status').forEach((sel) => {
    sel.addEventListener('change', async (e) => {
      const row = e.target.closest('tr');
      await api(`/leads/${row.dataset.id}`, { method: 'PUT', body: JSON.stringify({ status: e.target.value }) });
      loadLeads();
    });
  });

  tbody.querySelectorAll('button[data-action="save-actual"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      const price = +row.querySelector('.actual-sold-price').value;
      if (!price) { alert('Enter the actual sold price first.'); return; }
      await api(`/leads/${row.dataset.id}`, { method: 'PUT', body: JSON.stringify({ actualSoldPrice: price }) });
      loadLeads();
    });
  });

  tbody.querySelectorAll('button[data-action="run-eligibility"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      const income = +row.querySelector('.elig-income').value;
      if (!income) { alert('Enter a monthly income first.'); return; }
      await api(`/leads/${row.dataset.id}/eligibility`, { method: 'PUT', body: JSON.stringify({ monthlyIncome: income }) });
      loadLeads();
    });
  });
}

// --- Test Drives ---
async function loadTestDrives() {
  const rows = await api('/test-drives').catch(() => []);
  const tbody = document.getElementById('testDrivesTableBody');
  tbody.innerHTML = rows.map((r) => `
    <tr data-id="${r._id}">
      <td>${r.name}</td>
      <td>${r.phone}</td>
      <td>${r.carName}</td>
      <td>${new Date(r.createdAt).toLocaleString('en-IN')}</td>
      <td>
        <select class="td-status">
          <option value="new" ${r.status==='new'?'selected':''}>New</option>
          <option value="scheduled" ${r.status==='scheduled'?'selected':''}>Scheduled</option>
          <option value="completed" ${r.status==='completed'?'selected':''}>Completed</option>
          <option value="cancelled" ${r.status==='cancelled'?'selected':''}>Cancelled</option>
        </select>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="5" style="color:var(--slate-light);">No test drive requests yet.</td></tr>';

  tbody.querySelectorAll('.td-status').forEach((sel) => {
    sel.addEventListener('change', async (e) => {
      const row = e.target.closest('tr');
      await api(`/test-drives/${row.dataset.id}`, { method: 'PUT', body: JSON.stringify({ status: e.target.value }) });
    });
  });
}

// --- Contact Messages ---
async function loadMessages() {
  const rows = await api('/contact').catch(() => []);
  const tbody = document.getElementById('messagesTableBody');
  tbody.innerHTML = rows.map((m) => `
    <tr data-id="${m._id}">
      <td>${m.name}</td>
      <td>${m.email}</td>
      <td style="max-width:320px;">${m.message}</td>
      <td>${new Date(m.createdAt).toLocaleString('en-IN')}</td>
      <td>
        <select class="msg-status">
          <option value="new" ${m.status==='new'?'selected':''}>New</option>
          <option value="read" ${m.status==='read'?'selected':''}>Read</option>
          <option value="replied" ${m.status==='replied'?'selected':''}>Replied</option>
        </select>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="5" style="color:var(--slate-light);">No messages yet.</td></tr>';

  tbody.querySelectorAll('.msg-status').forEach((sel) => {
    sel.addEventListener('change', async (e) => {
      const row = e.target.closest('tr');
      await api(`/contact/${row.dataset.id}`, { method: 'PUT', body: JSON.stringify({ status: e.target.value }) });
    });
  });
}

// --- Insurance Requests ---
async function loadInsuranceRequests() {
  const rows = await api('/insurance').catch(() => []);
  const tbody = document.getElementById('insuranceTableBody');
  tbody.innerHTML = rows.map((r) => `
    <tr data-id="${r._id}">
      <td>${r.requestCode}</td>
      <td>${r.name}</td>
      <td>${r.email}<br><span style="color:var(--slate-light);font-size:12px;">${r.phone}</span></td>
      <td>${r.registrationNumber}</td>
      <td style="white-space:nowrap;">
        ${r.rcCopy ? `<a href="${r.rcCopy}" target="_blank" rel="noopener">RC</a>` : '<span style="color:var(--slate-light);">No RC</span>'}
        &nbsp;·&nbsp;
        ${r.previousInsuranceCopy ? `<a href="${r.previousInsuranceCopy}" target="_blank" rel="noopener">Prev. Policy</a>` : '<span style="color:var(--slate-light);">No policy</span>'}
      </td>
      <td>${new Date(r.createdAt).toLocaleString('en-IN')}</td>
      <td style="white-space:nowrap;">
        <select class="insurance-status">
          <option value="new" ${r.status==='new'?'selected':''}>New</option>
          <option value="contacted" ${r.status==='contacted'?'selected':''}>Contacted</option>
          <option value="quoted" ${r.status==='quoted'?'selected':''}>Quoted</option>
          <option value="closed" ${r.status==='closed'?'selected':''}>Closed</option>
        </select>
        <button class="btn-sm btn-del" data-action="delete-insurance">Delete</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="7" style="color:var(--slate-light);">No insurance requests yet.</td></tr>';

  tbody.querySelectorAll('.insurance-status').forEach((sel) => {
    sel.addEventListener('change', async (e) => {
      const row = e.target.closest('tr');
      await api(`/insurance/${row.dataset.id}`, { method: 'PUT', body: JSON.stringify({ status: e.target.value }) });
    });
  });
  tbody.querySelectorAll('button[data-action="delete-insurance"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      if (!confirm('Delete this insurance request permanently?')) return;
      await api(`/insurance/${row.dataset.id}`, { method: 'DELETE' });
      loadInsuranceRequests();
    });
  });
}

// --- Pricing ---
let pricingRows = [];
async function loadPricing() {
  pricingRows = await api('/valuation/catalog/prices').catch(() => []);
  const q = document.getElementById('pricingSearch')?.value.trim().toLowerCase() || '';
  renderPricing(q ? pricingRows.filter((r) => `${r.brand} ${r.model}`.toLowerCase().includes(q)) : pricingRows);
}

function renderPricing(rows) {
  const tbody = document.getElementById('pricingTableBody');
  tbody.innerHTML = rows.map((r) => `
    <tr data-brand="${r.brand}" data-model="${r.model}">
      <td>${r.brand}</td>
      <td>${r.model}</td>
      <td>₹ ${r.defaultPrice.toLocaleString('en-IN')}</td>
      <td><input type="number" class="price-input" value="${r.currentPrice}" style="width:120px;"></td>
      <td style="white-space:nowrap;">
        <button class="btn-sm btn-save" data-action="save-price">Save</button>
        ${r.overridden ? '<button class="btn-sm btn-del" data-action="reset-price">Reset</button>' : ''}
      </td>
    </tr>
  `).join('') || '<tr><td colspan="5" style="color:var(--slate-light);">No models found.</td></tr>';

  tbody.querySelectorAll('button[data-action="save-price"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      const basePrice = +row.querySelector('.price-input').value;
      await api('/valuation/catalog/prices', { method: 'PUT', body: JSON.stringify({ brand: row.dataset.brand, model: row.dataset.model, basePrice }) });
      loadPricing();
    });
  });
  tbody.querySelectorAll('button[data-action="reset-price"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      await api('/valuation/catalog/prices', { method: 'DELETE', body: JSON.stringify({ brand: row.dataset.brand, model: row.dataset.model }) });
      loadPricing();
    });
  });
}

document.getElementById('pricingSearch')?.addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  renderPricing(pricingRows.filter((r) => `${r.brand} ${r.model}`.toLowerCase().includes(q)));
});

// --- Variant pricing ---
let variantRows = [];
async function loadVariantPricing() {
  variantRows = await api('/valuation/catalog/variant-prices').catch(() => []);
  const q = document.getElementById('variantSearch')?.value.trim().toLowerCase() || '';
  renderVariantPricing(q ? variantRows.filter((r) => `${r.brand} ${r.model} ${r.variant}`.toLowerCase().includes(q)) : variantRows);
}

function renderVariantPricing(rows) {
  const tbody = document.getElementById('variantTableBody');
  tbody.innerHTML = rows.map((r) => `
    <tr data-brand="${r.brand}" data-model="${r.model}" data-variant="${r.variant}">
      <td>${r.brand}</td>
      <td>${r.model}</td>
      <td>${r.variant}</td>
      <td>₹ ${r.defaultPrice.toLocaleString('en-IN')}</td>
      <td><input type="number" class="variant-price-input" value="${r.currentPrice}" style="width:120px;"></td>
      <td style="white-space:nowrap;">
        <button class="btn-sm btn-save" data-action="save-variant-price">Save</button>
        ${r.overridden ? '<button class="btn-sm btn-del" data-action="reset-variant-price">Reset</button>' : ''}
      </td>
    </tr>
  `).join('') || '<tr><td colspan="6" style="color:var(--slate-light);">No variants found.</td></tr>';

  tbody.querySelectorAll('button[data-action="save-variant-price"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      const price = +row.querySelector('.variant-price-input').value;
      await api('/valuation/catalog/variant-prices', { method: 'PUT', body: JSON.stringify({ brand: row.dataset.brand, model: row.dataset.model, variant: row.dataset.variant, price }) });
      loadVariantPricing();
    });
  });
  tbody.querySelectorAll('button[data-action="reset-variant-price"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      await api('/valuation/catalog/variant-prices', { method: 'DELETE', body: JSON.stringify({ brand: row.dataset.brand, model: row.dataset.model, variant: row.dataset.variant }) });
      loadVariantPricing();
    });
  });
}

document.getElementById('variantSearch')?.addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  renderVariantPricing(variantRows.filter((r) => `${r.brand} ${r.model} ${r.variant}`.toLowerCase().includes(q)));
});

// --- Recalibration report ---
async function loadRecalibration() {
  const [drift, prices] = await Promise.all([
    api('/leads/drift-report').catch(() => []),
    api('/valuation/catalog/prices').catch(() => []),
  ]);
  const priceMap = new Map(prices.map((p) => [`${p.brand}::${p.model}`, p.currentPrice]));

  const tbody = document.getElementById('recalibrationTableBody');
  tbody.innerHTML = drift.map((d) => {
    const currentPrice = priceMap.get(`${d.brand}::${d.model}`);
    const suggestedPrice = currentPrice ? Math.round(currentPrice * d.suggestedBaseMultiplier / 1000) * 1000 : null;
    const driftColor = Math.abs(d.avgDriftPct) <= 8 ? 'var(--green,#1a9c4a)' : '#c0392b';
    return `
    <tr data-brand="${d.brand}" data-model="${d.model}" data-suggested="${suggestedPrice || ''}">
      <td>${d.brand}</td>
      <td>${d.model}</td>
      <td>${d.samples}</td>
      <td>₹ ${d.avgValuation.toLocaleString('en-IN')}</td>
      <td>₹ ${d.avgActualSoldPrice.toLocaleString('en-IN')}</td>
      <td style="color:${driftColor};font-weight:600;">${d.avgDriftPct > 0 ? '+' : ''}${d.avgDriftPct}%</td>
      <td style="white-space:nowrap;">
        ${suggestedPrice ? `₹ ${suggestedPrice.toLocaleString('en-IN')} <button class="btn-sm btn-save" data-action="apply-correction">Apply</button>` : '—'}
      </td>
    </tr>`;
  }).join('') || '<tr><td colspan="7" style="color:var(--slate-light);">No actual sold prices logged yet — record them in Sell-Car Leads to build this report.</td></tr>';

  tbody.querySelectorAll('button[data-action="apply-correction"]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const row = e.target.closest('tr');
      const basePrice = +row.dataset.suggested;
      await api('/valuation/catalog/prices', { method: 'PUT', body: JSON.stringify({ brand: row.dataset.brand, model: row.dataset.model, basePrice }) });
      alert(`${row.dataset.brand} ${row.dataset.model} price updated to ₹${basePrice.toLocaleString('en-IN')}.`);
      loadRecalibration();
    });
  });
}

// --- Account ---
document.getElementById('changePwBtn')?.addEventListener('click', async () => {
  const currentPassword = document.getElementById('curPassword').value;
  const newPassword = document.getElementById('newPassword').value;
  const msg = document.getElementById('pwMsg');
  msg.textContent = '';
  try {
    await api('/auth/change-password', { method: 'PUT', body: JSON.stringify({ currentPassword, newPassword }) });
    msg.style.color = 'var(--emerald)';
    msg.textContent = 'Password updated.';
    document.getElementById('curPassword').value = '';
    document.getElementById('newPassword').value = '';
  } catch (err) {
    msg.style.color = '#e14343';
    msg.textContent = err.message;
  }
});

loadCars();
loadLeads();

// Poll for new leads every 20s while that tab is open, so a fresh "sell my
// car" submission visibly flashes in without the owner needing to refresh.
setInterval(() => {
  const leadsTab = document.getElementById('tab-leads');
  const isTyping = leadsTab?.contains(document.activeElement) && document.activeElement !== document.body;
  if (leadsTab && leadsTab.style.display !== 'none' && !isTyping) loadLeads();
}, 20000);
