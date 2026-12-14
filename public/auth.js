/* ============================================================
   SoftGram — تسجيل الدخول وإنشاء الحساب (auth.js)
   ============================================================ */
(function () {
  const SG = window.SG;
  let mode = 'login';

  const params = new URLSearchParams(location.search);
  const nextPage = (() => {
    const raw = params.get('next') || 'index.html';
    // نقبل أسماء صفحات الموقع فقط
    return /^[a-z0-9._-]+\.html$/i.test(raw) ? raw : 'index.html';
  })();

  const copy = {
    login: { title: 'سجل الدخول إلى SoftGram', sub: 'سجل دخولك عشان تنشر وتتفاعل مع أصحابك.', button: 'تسجيل الدخول' },
    signup: { title: 'اعمل حساب على SoftGram', sub: 'دقيقة واحدة وتبقى جوه SoftGram.', button: 'إنشاء الحساب' }
  };

  function setMode(next) {
    mode = next;
    SG.qsa('.auth-tabs button').forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    const text = copy[mode];
    document.getElementById('auth-title').textContent = text.title;
    document.getElementById('auth-sub').textContent = text.sub;
    const submit = document.getElementById('submit-btn');
    submit.textContent = text.button;
    const pass = document.getElementById('password');
    pass.setAttribute('autocomplete', mode === 'login' ? 'current-password' : 'new-password');
  }

  async function submit(event) {
    event.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const button = document.getElementById('submit-btn');

    if (!username || !password) {
      SG.toast('اكتب اسم المستخدم وكلمة المرور', 'error');
      return;
    }
    if (mode === 'signup' && password.length < 3) {
      SG.toast('كلمة المرور قصيرة، 3 حروف على الأقل', 'error');
      return;
    }

    button.disabled = true;
    const label = button.textContent;
    button.textContent = 'لحظة...';

    try {
      if (mode === 'signup') {
        await SG.api('/api/auth?action=signup', { method: 'POST', body: { username, password } });
      }
      const data = await SG.api('/api/auth?action=login', { method: 'POST', body: { username, password } });
      SG.token.set(data.token);
      SG.user.set(data.username || username);
      SG.toast(mode === 'signup' ? 'تم إنشاء حسابك' : 'تم تسجيل الدخول');
      setTimeout(() => location.replace(nextPage), 400);
    } catch (err) {
      SG.toast(err.message, 'error');
      button.disabled = false;
      button.textContent = label;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (SG.isLoggedIn()) {
      location.replace(nextPage);
      return;
    }
    SG.qsa('.auth-tabs button').forEach((btn) => {
      btn.addEventListener('click', () => setMode(btn.dataset.mode));
    });
    document.getElementById('auth-form').addEventListener('submit', submit);
    document.getElementById('toggle-pass').addEventListener('click', () => {
      const pass = document.getElementById('password');
      pass.type = pass.type === 'password' ? 'text' : 'password';
    });
    setMode('login');
  });
})();
