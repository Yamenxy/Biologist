
/* ===== Registration Page JS ===== */

const REGISTER_API = 'https://script.google.com/macros/s/AKfycbw6nis1C5kB53jOtyoZ27cnCYBmpguihlzygl2xvpZay05lkctdWxJikJXAXSELhH0T/exec';

let scannerRunning = false;

document.addEventListener('DOMContentLoaded', () => {

  // If already logged in, redirect to profile
  const user = getLoggedInUser();

  if (user) {
    window.location.href = 'profile.html';
    return;
  }

  // Enable manual student code entry
const codeInput = document.getElementById('studentCode');

if (codeInput) {

    // Allow the user to type the code manually
    codeInput.removeAttribute('readonly');
    codeInput.removeAttribute('disabled');

    codeInput.addEventListener('input', function () {

        // Allow numbers only, maximum 5 digits
        this.value = this.value.replace(/[^0-9]/g, '').slice(0, 5);

    });

    // Prevent accidental spaces
    codeInput.addEventListener('keydown', function (e) {

        if (e.key === ' ') {
            e.preventDefault();
        }

    });

}

  // Scanner buttons
  const startBtn = document.getElementById('startScanBtn');
  const stopBtn = document.getElementById('stopScanBtn');

  if (startBtn) startBtn.addEventListener('click', startScanner);
  if (stopBtn) stopBtn.addEventListener('click', stopScanner);

  // Form submission
  const form = document.getElementById('registerForm');

  if (form) {
    form.addEventListener('submit', handleRegistration);
  }

});


/* ==================== Barcode Scanner ==================== */

function startScanner() {

  const scannerEl = document.getElementById('scannerArea');
  const startBtn = document.getElementById('startScanBtn');
  const stopBtn = document.getElementById('stopScanBtn');

  if (!scannerEl) return;

  scannerEl.style.display = 'block';
  startBtn.style.display = 'none';
  stopBtn.style.display = 'inline-flex';

  if (typeof Quagga === 'undefined') {
    showToast('Scanner library not loaded', 'error');
    return;
  }

  try {
    if (scannerRunning) Quagga.stop();
  } catch (e) {}

  try {
    if (typeof Quagga.offDetected === 'function') {
      Quagga.offDetected();
    }
  } catch (e) {}

  if (location.protocol === 'http:' && location.hostname !== 'localhost') {
    showToast('Camera may be blocked: serve the site over HTTPS or use localhost', 'warning');
  }

  const tryConfigs = [

    {
      inputStream: {
        name: "Live",
        type: "LiveStream",
        target: scannerEl,
        constraints: {
          facingMode: "environment",
          width: { ideal: 640 },
          height: { ideal: 480 }
        }
      },
      locator: { patchSize: "medium", halfSample: true },
      numOfWorkers: (navigator.hardwareConcurrency || 2),
      decoder: {
        readers: [
          "code_128_reader",
          "ean_reader",
          "ean_8_reader",
          "code_39_reader",
          "upc_reader",
          "i2of5_reader"
        ]
      },
      locate: true
    },

    {
      inputStream: {
        name: "Live",
        type: "LiveStream",
        target: scannerEl,
        constraints: { facingMode: "environment" }
      },
      locator: { patchSize: "large", halfSample: true },
      numOfWorkers: 1,
      decoder: {
        readers: [
          "code_128_reader",
          "ean_reader",
          "code_39_reader"
        ]
      },
      locate: true
    },

    {
      inputStream: {
        name: "Live",
        type: "LiveStream",
        target: scannerEl
      },
      locator: { patchSize: "large", halfSample: true },
      numOfWorkers: 1,
      decoder: {
        readers: ["code_128_reader"]
      },
      locate: true
    }

  ];

  const initQuagga = (configs, idx = 0) => {

    if (idx >= configs.length) {
      showToast('Camera error: No compatible camera constraints found', 'error');
      stopScanner();
      return;
    }

    const cfgAttempt = configs[idx];

    Quagga.init(cfgAttempt, (err) => {

      if (err) {

        console.warn('Quagga init attempt failed', idx, err && err.name);

        if (
          err &&
          (
            err.name === 'OverconstrainedError' ||
            err.name === 'ConstraintNotSatisfiedError' ||
            err.constraint
          )
        ) {
          initQuagga(configs, idx + 1);
          return;
        }

        console.error('Quagga init error', err);

        const msg = err && err.name
          ? `${err.name}: ${err.message || ''}`
          : 'Camera error';

        showToast('Camera error: ' + msg, 'error');
        stopScanner();
        return;

      }

      try {

        Quagga.start();
        scannerRunning = true;

      } catch (startErr) {

        console.error('Quagga start failed', startErr);
        showToast('Unable to start scanner', 'error');
        stopScanner();

      }

    });

  };

  // Detection handler
  const onDetectedHandler = (result) => {

    try {

      const code = result && result.codeResult && result.codeResult.code;

      if (code) {

        const codeInput = document.getElementById('studentCode');

        if (codeInput) {
          codeInput.value = String(code).replace(/\D/g, '').slice(0, 5);
        }

        stopScanner();

        showToast('تم مسح الكود: ' + code, 'success');

      }

    } catch (e) {

      console.error('onDetected handler error', e);

    }

  };

  if (typeof Quagga.onDetected === 'function') {
    Quagga.onDetected(onDetectedHandler);
  } else if (typeof Quagga.addListener === 'function') {
    Quagga.addListener('detected', onDetectedHandler);
  }

  initQuagga(tryConfigs);

}


function stopScanner() {

  if (scannerRunning && typeof Quagga !== 'undefined') {
    try {
      Quagga.stop();
    } catch (e) {}

    scannerRunning = false;
  }

  const scannerEl = document.getElementById('scannerArea');

  if (scannerEl) {
    scannerEl.style.display = 'none';
  }

  const startBtn = document.getElementById('startScanBtn');
  const stopBtn = document.getElementById('stopScanBtn');

  if (startBtn) startBtn.style.display = 'inline-flex';
  if (stopBtn) stopBtn.style.display = 'none';

}


/* ==================== Name Validation ==================== */

function isArabicName(name) {

  return /^[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\s]+$/.test(name);

}


function validateFullName(name) {

  const parts = name.trim().split(/\s+/).filter(p => p.length > 0);

  if (parts.length < 4) {
    return { valid: false, reason: 'short' };
  }

  if (!isArabicName(name)) {
    return { valid: false, reason: 'notArabic' };
  }

  if (parts.some(p => p.length < 2)) {
    return { valid: false, reason: 'partTooShort' };
  }

  return { valid: true };

}


/* ==================== Phone Validation ==================== */

function validatePhone(phone) {

  const s = String(phone || '').replace(/\D/g, '');

  const local = s.replace(/^20/, '').replace(/^0+/, '');

  return /^1[0-9]{9}$/.test(local);

}


function formatToPlus20(phone) {

  let s = String(phone || '').replace(/\D/g, '');

  s = s.replace(/^0+/, '');
  s = s.replace(/^20/, '');

  return '+20' + s;

}


/* ==================== Registration Handler ==================== */

async function handleRegistration(e) {

  e.preventDefault();

  const alertEl = document.getElementById('regAlert');
  const submitBtn = document.getElementById('submitBtn');

  const studentCode = document.getElementById('studentCode').value.trim();
  const gradeLevelEl = document.getElementById('gradeLevel');
  const gradeLevel = gradeLevelEl ? gradeLevelEl.value : '';

  const studentName = document.getElementById('studentName').value.trim();
  const studentPhone = document.getElementById('studentPhone').value.trim();
  const parentPhone = document.getElementById('parentPhone').value.trim();

  const center = document.getElementById('center').value;
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirmPassword').value;

  alertEl.innerHTML = '';

  // Validate student code: manual entry or barcode
  if (!studentCode) {

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Please enter your student code or scan your barcode"
              data-ar="يرجى إدخال كود الطالب أو مسح الباركود">
          Please enter your student code or scan your barcode
        </span>
      </div>`;

    document.getElementById('studentCode').focus();
    return;

  }

  // Exactly 5 digits between 30000 and 32000
  if (
    !/^\d{5}$/.test(studentCode) ||
    Number(studentCode) < 30000 ||
    Number(studentCode) > 32000
  ) {

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Student code must be 5 digits between 30000 and 32000"
              data-ar="كود الطالب يجب أن يتكون من 5 أرقام بين 30000 و 32000">
          Student code must be 5 digits between 30000 and 32000
        </span>
      </div>`;

    document.getElementById('studentCode').focus();
    return;

  }

  // Grade validation
  if (!gradeLevel) {

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Please select your grade"
              data-ar="يرجى اختيار الصف">
          Please select your grade
        </span>
      </div>`;

    if (gradeLevelEl) gradeLevelEl.focus();
    return;

  }

  // Name validation
  const nameCheck = validateFullName(studentName);

  if (!nameCheck.valid) {

    let msg = '';

    if (nameCheck.reason === 'notArabic') {

      msg = '<span data-en="Name must be in Arabic only" data-ar="الاسم يجب أن يكون بالعربي فقط">الاسم يجب أن يكون بالعربي فقط</span>';

    } else if (nameCheck.reason === 'short') {

      msg = '<span data-en="Enter your full 4-part name" data-ar="أدخل اسمك الرباعي (4 أجزاء على الأقل)">أدخل اسمك الرباعي (4 أجزاء على الأقل)</span>';

    } else {

      msg = '<span data-en="Each name part must be at least 2 letters" data-ar="كل جزء من الاسم يجب أن يكون حرفين على الأقل">كل جزء من الاسم يجب أن يكون حرفين على الأقل</span>';

    }

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        ${msg}
      </div>`;

    document.getElementById('studentName').focus();
    return;

  }

  // Required fields
  if (!studentName || !studentPhone || !parentPhone || !center || !password) {

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Please fill all fields"
              data-ar="يرجى ملء جميع الحقول">
          Please fill all fields
        </span>
      </div>`;

    return;

  }

  // Phone validation
  if (!validatePhone(studentPhone)) {

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Invalid student phone (01XXXXXXXXX)"
              data-ar="رقم الطالب غير صحيح (01XXXXXXXXX)">
          Invalid student phone (01XXXXXXXXX)
        </span>
      </div>`;

    return;

  }

  if (!validatePhone(parentPhone)) {

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Invalid parent phone (01XXXXXXXXX)"
              data-ar="رقم ولي الأمر غير صحيح (01XXXXXXXXX)">
          Invalid parent phone (01XXXXXXXXX)
        </span>
      </div>`;

    return;

  }

  // Format phones
  const formattedStudentPhone = formatToPlus20(studentPhone);
  const formattedParentPhone = formatToPlus20(parentPhone);

  // Phones must be different
  if (formattedStudentPhone === formattedParentPhone) {

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Student phone and parent phone must be different"
              data-ar="رقم الطالب ورقم ولي الأمر يجب أن يكونا مختلفين">
          Student phone and parent phone must be different
        </span>
      </div>`;

    return;

  }

  // Password validation
  if (password.length < 6) {

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Password must be at least 6 characters"
              data-ar="كلمة المرور يجب أن تكون 6 أحرف على الأقل">
          Password must be at least 6 characters
        </span>
      </div>`;

    return;

  }

  if (password !== confirmPassword) {

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Passwords do not match"
              data-ar="كلمتا المرور غير متطابقتين">
          Passwords do not match
        </span>
      </div>`;

    return;

  }

  // Submit registration
  submitBtn.disabled = true;

  submitBtn.innerHTML = `
    <i class="fas fa-spinner fa-spin"></i>
    <span data-en="Registering..." data-ar="جاري التسجيل...">
      Registering...
    </span>`;

  const formData = new FormData();

  formData.append('studentCode', studentCode);
  formData.append('gradeLevel', gradeLevel);
  formData.append('classLevel', gradeLevel);
  formData.append('studentName', studentName);
  formData.append('phone', formattedStudentPhone);
  formData.append('parentPhone', formattedParentPhone);
  formData.append('center', center);
  formData.append('password', password);

  try {

    const response = await fetch(REGISTER_API, {
      method: 'POST',
      body: formData,
      credentials: 'omit',
      redirect: 'follow'
    });

    let data;

    try {

      data = await response.json();

    } catch (parseErr) {

      // Verify registration if response cannot be parsed
      try {

        const verifyResp = await fetch(
          `${REGISTER_API}?action=login&code=${encodeURIComponent(studentCode)}&password=${encodeURIComponent(password)}`
        );

        const verifyData = await verifyResp.json();

        if (verifyData.status === 'success') {

          data = { status: 'success' };

        } else {

          data = {
            status: 'error',
            message: 'حدث خطأ أثناء التسجيل. حاول مرة أخرى / Registration error. Please try again.'
          };

        }

      } catch (verifyErr) {

        data = {
          status: 'error',
          message: 'حدث خطأ أثناء التسجيل. حاول مرة أخرى / Registration error. Please try again.'
        };

      }

    }

    if (data.status === 'error') {

      alertEl.innerHTML = `
        <div class="alert alert-error">
          <i class="fas fa-exclamation-circle"></i>
          ${data.message || 'Registration failed'}
        </div>`;

      alertEl.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });

    } else {

      alertEl.innerHTML = `
        <div class="alert alert-success">
          <i class="fas fa-check-circle"></i>
          <span data-en="Registration successful!"
                data-ar="تم التسجيل بنجاح!">
            Registration successful!
          </span>
        </div>`;

      showToast('تم التسجيل بنجاح!', 'success');

      // Auto-login
      try {

        const loginResp = await fetch(
          `${REGISTER_API}?action=login&code=${encodeURIComponent(studentCode)}&password=${encodeURIComponent(password)}`
        );

        const loginData = await loginResp.json();

        if (loginData.status === 'success' && loginData.data) {

          localStorage.setItem(
            'loggedInUser',
            JSON.stringify(loginData.data)
          );

        }

      } catch (err) {
        console.error('Auto-login error:', err);
      }

      setTimeout(() => {
        window.location.href = 'profile.html';
      }, 1500);

    }

  } catch (err) {

    console.error('Registration error:', err);

    alertEl.innerHTML = `
      <div class="alert alert-error">
        <i class="fas fa-exclamation-circle"></i>
        <span data-en="Registration failed. Please try again."
              data-ar="فشل التسجيل. حاول مرة أخرى.">
          فشل التسجيل. حاول مرة أخرى.
        </span>
      </div>`;

    alertEl.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });

  } finally {

    submitBtn.disabled = false;

    submitBtn.innerHTML = `
      <i class="fas fa-user-plus"></i>
      <span data-en="Register" data-ar="تسجيل">
        Register
      </span>`;

  }

}
