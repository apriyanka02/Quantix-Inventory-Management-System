document.addEventListener('DOMContentLoaded', () => {
    const eyeIcon = document.querySelector('.eye-icon');
    if (eyeIcon) {
        eyeIcon.addEventListener('click', function () {
            const pwd = document.getElementById('password');
            if (!pwd) return;
            if (pwd.type === 'password') {
                pwd.type = 'text';
                this.style.color = '#4F46E5';
            } else {
                pwd.type = 'password';
                this.style.color = '#9ca3af';
            }
        });
    }

    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            const btn = document.getElementById('loginBtn');
            const errorDiv = document.getElementById('errorMessage');
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            if (errorDiv) errorDiv.style.display = 'none';
            const originalText = btn.innerHTML;
            btn.innerHTML = '<span style="display:inline-block; width:16px; height:16px; border:2px solid rgba(255,255,255,0.3); border-radius:50%; border-top-color:white; animation:spin 1s ease-in-out infinite;"></span> Logging in...';
            btn.style.opacity = '0.8';
            btn.disabled = true;

            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                const data = await response.json();

                if (response.ok) {
                    window.location.href = 'dashboard.html';
                } else {
                    if (errorDiv) {
                        errorDiv.textContent = data.message || 'Invalid credentials. Please try again.';
                        errorDiv.style.display = 'block';
                    }
                    btn.innerHTML = originalText;
                    btn.style.opacity = '1';
                    btn.disabled = false;
                }
            } catch (error) {
                if (errorDiv) {
                    errorDiv.textContent = 'Network error. Please make sure the server is running.';
                    errorDiv.style.display = 'block';
                }
                btn.innerHTML = originalText;
                btn.style.opacity = '1';
                btn.disabled = false;
            }
        });
    }

    const exploreDemoBtn = document.getElementById('exploreDemoBtn');
    if (exploreDemoBtn) {
        exploreDemoBtn.addEventListener('click', async function () {
            const errorDiv = document.getElementById('errorMessage');
            if (errorDiv) errorDiv.style.display = 'none';
            const originalText = this.innerHTML;
            this.innerHTML = '<span style="display:inline-block; width:16px; height:16px; border:2px solid rgba(79,70,229,0.3); border-radius:50%; border-top-color:#4F46E5; animation:spin 1s ease-in-out infinite;"></span> Opening Demo...';
            this.disabled = true;

            try {
                const res = await fetch('/api/auth/demo', { method: 'POST' });
                if (res.ok) {
                    window.location.href = 'dashboard.html';
                } else {
                    const data = await res.json();
                    if (errorDiv) {
                        errorDiv.textContent = data.message || 'Failed to open demo workspace.';
                        errorDiv.style.display = 'block';
                    }
                    this.innerHTML = originalText;
                    this.disabled = false;
                }
            } catch (e) {
                if (errorDiv) {
                    errorDiv.textContent = 'Network error connecting to demo workspace.';
                    errorDiv.style.display = 'block';
                }
                this.innerHTML = originalText;
                this.disabled = false;
            }
        });
    }

    const style = document.createElement('style');
    style.innerHTML = '@keyframes spin { to { transform: rotate(360deg); } }';
    document.head.appendChild(style);
});
