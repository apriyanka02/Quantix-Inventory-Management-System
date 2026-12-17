document.addEventListener('DOMContentLoaded', () => {
    const eyeIcons = document.querySelectorAll('.eye-icon');
    eyeIcons.forEach(icon => {
        icon.addEventListener('click', function () {
            const input = this.previousElementSibling;
            if (!input) return;
            if (input.type === 'password') {
                input.type = 'text';
                this.style.color = '#4F46E5';
            } else {
                input.type = 'password';
                this.style.color = '#9ca3af';
            }
        });
    });

    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            const btn = document.getElementById('registerBtn');
            const statusDiv = document.getElementById('statusMessage');
            const name = document.getElementById('name').value;
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const confirmPassword = document.getElementById('confirmPassword').value;

            if (password !== confirmPassword) {
                if (statusDiv) {
                    statusDiv.textContent = 'Passwords do not match';
                    statusDiv.style.color = '#ef4444';
                    statusDiv.style.backgroundColor = '#fee2e2';
                    statusDiv.style.display = 'block';
                }
                return;
            }

            if (statusDiv) statusDiv.style.display = 'none';
            const originalText = btn.innerHTML;
            btn.innerHTML = '<span style="display:inline-block; width:16px; height:16px; border:2px solid rgba(255,255,255,0.3); border-radius:50%; border-top-color:white; animation:spin 1s ease-in-out infinite;"></span> Creating account...';
            btn.style.opacity = '0.8';
            btn.disabled = true;

            try {
                const response = await fetch('/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, email, password, confirmPassword })
                });

                const data = await response.json();

                if (response.ok) {
                    if (statusDiv) {
                        statusDiv.textContent = 'Account created successfully! Redirecting...';
                        statusDiv.style.color = '#10b981';
                        statusDiv.style.backgroundColor = '#d1fae5';
                        statusDiv.style.display = 'block';
                    }
                    setTimeout(() => {
                        window.location.href = 'login.html';
                    }, 1500);
                } else {
                    if (statusDiv) {
                        statusDiv.textContent = data.message || 'Registration failed. Please try again.';
                        statusDiv.style.color = '#ef4444';
                        statusDiv.style.backgroundColor = '#fee2e2';
                        statusDiv.style.display = 'block';
                    }
                    btn.innerHTML = originalText;
                    btn.style.opacity = '1';
                    btn.disabled = false;
                }
            } catch (error) {
                if (statusDiv) {
                    statusDiv.textContent = 'Network error. Please make sure the server is running.';
                    statusDiv.style.color = '#ef4444';
                    statusDiv.style.backgroundColor = '#fee2e2';
                    statusDiv.style.display = 'block';
                }
                btn.innerHTML = originalText;
                btn.style.opacity = '1';
                btn.disabled = false;
            }
        });
    }

    const style = document.createElement('style');
    style.innerHTML = '@keyframes spin { to { transform: rotate(360deg); } }';
    document.head.appendChild(style);
});
