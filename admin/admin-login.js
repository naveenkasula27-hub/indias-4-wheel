function enterDashboard(token, admin) {
  localStorage.setItem('i4w_admin_token', token);
  localStorage.setItem('i4w_admin_name', admin.name);
  localStorage.setItem('i4w_admin_is_demo', admin.isDemo ? '1' : '');
  window.location.href = '/admin/dashboard.html';
}

document.querySelectorAll('.admin-auth-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.admin-auth-tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.admin-auth-form').forEach((f) => f.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`${tab.dataset.form}Form`).classList.add('active');
  });
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const errorEl = document.getElementById('loginError');
  errorEl.style.display = 'none';

  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    enterDashboard(data.token, data.admin);
  } catch (err) {
    errorEl.textContent = err.message === 'Failed to fetch'
      ? 'Could not reach the server. Is the backend running?'
      : err.message;
    errorEl.style.display = 'block';
  }
});

document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById('signupError');
  errorEl.style.display = 'none';
  try {
    const res = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('suName').value,
        email: document.getElementById('suEmail').value,
        password: document.getElementById('suPassword').value,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Sign up failed');
    enterDashboard(data.token, data.admin);
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.style.display = 'block';
  }
});

document.getElementById('sendOtpBtn').addEventListener('click', async () => {
  const errorEl = document.getElementById('otpError');
  const devNotice = document.getElementById('otpDevNotice');
  errorEl.style.display = 'none';
  const phone = document.getElementById('otpPhone').value;
  if (!/^[0-9]{10}$/.test(phone)) {
    errorEl.textContent = 'Enter a valid 10-digit mobile number';
    errorEl.style.display = 'block';
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not send OTP');
    document.getElementById('otpCodeField').style.display = 'block';
    if (data.devOtp) {
      devNotice.style.display = 'block';
      devNotice.textContent = `Demo mode (no SMS provider connected yet): your OTP is ${data.devOtp}`;
    } else {
      devNotice.style.display = 'none';
    }
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.style.display = 'block';
  }
});

document.getElementById('resendOtpBtn').addEventListener('click', () => {
  document.getElementById('sendOtpBtn').click();
});

document.getElementById('otpForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById('otpError');
  errorEl.style.display = 'none';
  try {
    const res = await fetch(`${API_BASE}/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: document.getElementById('otpPhone').value, code: document.getElementById('otpCode').value }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Verification failed');
    enterDashboard(data.token, data.admin);
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.style.display = 'block';
  }
});
