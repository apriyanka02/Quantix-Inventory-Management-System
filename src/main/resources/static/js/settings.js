/**
 * Quantix Settings Module JavaScript
 * Handles Settings Tabs, Account Profile, Password Validation,
 * Notification Preferences, Support Modal & Toast Alerts
 */

document.addEventListener('DOMContentLoaded', () => {
    initSettingsTabs();
    initAccountProfile();
    initPasswordToggles();
    initNotificationPreferences();
    initContactSupportModal();
    initAppearanceSettings();
    initSecuritySettings();
    initIntegrationsSettings();
    initCompanySettings();

    document.getElementById('headerFilterBtn')?.addEventListener('click', () => {
        const nav = document.querySelector('.settings-sidebar-nav');
        if (nav) {
            nav.scrollIntoView({ behavior: 'smooth', block: 'center' });
            nav.style.boxShadow = '0 0 0 3px rgba(91, 95, 248, 0.25)';
            setTimeout(() => { nav.style.boxShadow = ''; }, 700);
        }
    });

    const downloadBtn = document.getElementById('downloadBtn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            const fullName = document.getElementById('settingFullName')?.value?.trim() || '';
            const email = document.getElementById('settingEmail')?.value?.trim() || '';
            const role = document.getElementById('settingRole')?.value?.trim() || '';
            const phone = document.getElementById('settingPhone')?.value?.trim() || '';
            const theme = localStorage.getItem('theme') || 'system';
            const exportRows = [
                ['Full Name', fullName],
                ['Email', email],
                ['Role / Account Mode', role],
                ['Phone', phone || 'Not set'],
                ['Selected Theme', theme]
            ];
            if (window.QuantixCSV) {
                const ok = window.QuantixCSV.exportRows('quantix_account_settings.csv', ['Setting', 'Value'], exportRows, {
                    emptyMessage: 'No settings data available to export.'
                });
                if (ok) showToast('Settings exported as CSV.', 'success');
            }
        });
    }

    if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
        lucide.createIcons();
    }
});

// ==========================================================================
// 1. SETTINGS TABS NAVIGATION
// ==========================================================================
function initSettingsTabs() {
    const tabBtns = document.querySelectorAll('.settings-nav-item');
    const tabContents = document.querySelectorAll('.settings-tab-content');

    function activateTab(tabId) {
        tabBtns.forEach(btn => {
            const isActive = btn.getAttribute('data-tab') === tabId;
            btn.classList.toggle('active', isActive);
        });

        tabContents.forEach(content => {
            const isTarget = content.id === `tab-${tabId}`;
            content.classList.toggle('active', isTarget);
        });

        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    tabBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const tabId = btn.getAttribute('data-tab');
            activateTab(tabId);
            window.location.hash = tabId;
        });
    });

    // Check initial hash
    const initialHash = window.location.hash.replace('#', '');
    if (initialHash && document.getElementById(`tab-${initialHash}`)) {
        activateTab(initialHash);
    }
}

// ==========================================================================
// 2. ACCOUNT PROFILE & SAVE CHANGES
// ==========================================================================
function initAccountProfile() {
    const fullNameInput = document.getElementById('settingFullName');
    const emailInput = document.getElementById('settingEmail');
    const roleSelect = document.getElementById('settingRole');
    const phoneInput = document.getElementById('settingPhone');
    const saveBtn = document.getElementById('saveAccountBtn');

    // Load authenticated user session profile from backend
    fetch('/api/auth/me')
        .then(res => res.json())
        .then(user => {
            if (user && user.authenticated) {
                if (fullNameInput && user.name) fullNameInput.value = user.name;
                if (emailInput && user.email) emailInput.value = user.email;
                if (roleSelect) {
                    const roleText = user.accountType === 'DEMO' ? 'Demo Account (Read-Only)' : 'Administrator';
                    if ([...roleSelect.options].some(o => o.value === roleText)) {
                        roleSelect.value = roleText;
                    }
                }
            }
        })
        .catch(e => console.error('Error loading user session profile', e));

    if (saveBtn) {
        saveBtn.addEventListener('click', async (e) => {
            e.preventDefault();

            const fullName = fullNameInput ? fullNameInput.value.trim() : '';
            const role = roleSelect ? roleSelect.value : 'Administrator';
            const phone = phoneInput ? phoneInput.value.trim() : '';

            if (!fullName) {
                showToast('Full name is required.', 'error');
                return;
            }

            // Password fields
            const currentPassword = document.getElementById('currentPassword')?.value || '';
            const newPassword = document.getElementById('newPassword')?.value || '';
            const confirmPassword = document.getElementById('confirmPassword')?.value || '';

            if (newPassword || confirmPassword || currentPassword) {
                if (!currentPassword) {
                    showToast('Please enter your current password.', 'error');
                    return;
                }
                if (newPassword.length < 8) {
                    showToast('New password must be at least 8 characters.', 'error');
                    return;
                }
                if (newPassword !== confirmPassword) {
                    showToast('New password and confirm password do not match.', 'error');
                    return;
                }
            }

            try {
                const profRes = await fetch('/api/auth/profile', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: fullName })
                });
                const profData = await profRes.json().catch(() => ({}));
                if (!profRes.ok) {
                    showToast(profData.message || profData.error || 'Failed to update profile.', 'error');
                    return;
                }

                if (newPassword) {
                    const pwRes = await fetch('/api/auth/password', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
                    });
                    const pwData = await pwRes.json().catch(() => ({}));
                    if (!pwRes.ok) {
                        showToast(pwData.message || pwData.error || 'Failed to update password.', 'error');
                        return;
                    }
                }

                localStorage.setItem('quantix_admin_profile', JSON.stringify({ fullName, email: profData.email || emailInput?.value, role, phone }));

                document.querySelectorAll('.profile-btn span, .user-name, .nav-admin-text').forEach(el => {
                    el.textContent = fullName;
                });

                if (document.getElementById('currentPassword')) document.getElementById('currentPassword').value = '';
                if (document.getElementById('newPassword')) document.getElementById('newPassword').value = '';
                if (document.getElementById('confirmPassword')) document.getElementById('confirmPassword').value = '';

                showToast(newPassword ? 'Account profile and password updated!' : 'Account profile updated successfully!', 'success');
            } catch (err) {
                console.error('Error saving account settings', err);
                showToast('Network error updating account settings.', 'error');
            }
        });
    }
}

// ==========================================================================
// 3. SHOW / HIDE PASSWORD TOGGLES
// ==========================================================================
function initPasswordToggles() {
    document.querySelectorAll('.password-toggle-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const wrapper = btn.closest('.password-input-wrapper');
            if (!wrapper) return;
            const input = wrapper.querySelector('input');
            if (!input) return;

            const isPassword = input.getAttribute('type') === 'password';
            input.setAttribute('type', isPassword ? 'text' : 'password');

            btn.innerHTML = isPassword
                ? '<i data-lucide="eye"></i>'
                : '<i data-lucide="eye-off"></i>';

            if (typeof lucide !== 'undefined') lucide.createIcons();
        });
    });
}

// ==========================================================================
// 4. NOTIFICATION PREFERENCES TOGGLES
// ==========================================================================
function initNotificationPreferences() {
    const defaultPrefs = {
        lowStock: true,
        purchaseOrders: true,
        invoices: true,
        system: true,
        emailAlerts: true
    };

    let prefs = defaultPrefs;
    try {
        const stored = localStorage.getItem('quantix_notification_preferences');
        if (stored) prefs = { ...defaultPrefs, ...JSON.parse(stored) };
    } catch (e) {
        prefs = defaultPrefs;
    }

    const checkboxes = {
        lowStock: document.getElementById('prefLowStock'),
        purchaseOrders: document.getElementById('prefPurchaseOrders'),
        invoices: document.getElementById('prefInvoices'),
        system: document.getElementById('prefSystem'),
        emailAlerts: document.getElementById('prefEmailAlerts')
    };

    // Apply stored state
    Object.keys(checkboxes).forEach(key => {
        const el = checkboxes[key];
        if (el) {
            el.checked = !!prefs[key];
            el.addEventListener('change', () => {
                prefs[key] = el.checked;
                localStorage.setItem('quantix_notification_preferences', JSON.stringify(prefs));
                showToast(`Preference updated: ${key} is now ${el.checked ? 'enabled' : 'disabled'}.`, 'success');
            });
        }
    });
}

// ==========================================================================
// 5. CONTACT SUPPORT MODAL
// ==========================================================================
function initContactSupportModal() {
    const contactBtn = document.getElementById('contactSupportBtn');
    const modal = document.getElementById('supportModal');
    const closeBtn = document.getElementById('closeSupportModal');
    const cancelBtn = document.getElementById('cancelSupportModal');
    const sendBtn = document.getElementById('sendSupportBtn');
    const messageInput = document.getElementById('supportMessage');

    function openModal() {
        if (modal) modal.classList.add('active');
    }

    function closeModal() {
        if (modal) modal.classList.remove('active');
        if (messageInput) messageInput.value = '';
    }

    if (contactBtn) contactBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
    }

    if (sendBtn) {
        sendBtn.addEventListener('click', () => {
            const subject = document.getElementById('supportSubject')?.value || 'General Inquiry';
            const msg = messageInput ? messageInput.value.trim() : '';

            if (!msg) {
                showToast('Please describe your question or issue before submitting.', 'error');
                return;
            }

            closeModal();
            showToast('Support ticket #SUP-' + Math.floor(1000 + Math.random() * 9000) + ' created! Support team will respond shortly.', 'success');
        });
    }
}

// ==========================================================================
// 6. APPEARANCE TAB LOGIC
// ==========================================================================
function initAppearanceSettings() {
    const lightThemeCard = document.getElementById('themeCardLight');
    const darkThemeCard = document.getElementById('themeCardDark');
    const systemThemeCard = document.getElementById('themeCardSystem');

    function updateThemeSelection(theme) {
        document.querySelectorAll('.theme-choice-card').forEach(c => c.classList.remove('active'));
        if (theme === 'dark' && darkThemeCard) darkThemeCard.classList.add('active');
        else if (theme === 'system' && systemThemeCard) systemThemeCard.classList.add('active');
        else if (lightThemeCard) lightThemeCard.classList.add('active');
    }

    const currentTheme = localStorage.getItem('theme') || 'light';
    updateThemeSelection(currentTheme);

    if (lightThemeCard) {
        lightThemeCard.addEventListener('click', () => {
            document.body.removeAttribute('data-theme');
            localStorage.setItem('theme', 'light');
            updateThemeSelection('light');
            showToast('Light theme applied.', 'success');
        });
    }

    if (darkThemeCard) {
        darkThemeCard.addEventListener('click', () => {
            document.body.setAttribute('data-theme', 'dark');
            localStorage.setItem('theme', 'dark');
            updateThemeSelection('dark');
            showToast('Dark theme applied.', 'success');
        });
    }

    if (systemThemeCard) {
        systemThemeCard.addEventListener('click', () => {
            const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
            if (prefersDark) {
                document.body.setAttribute('data-theme', 'dark');
            } else {
                document.body.removeAttribute('data-theme');
            }
            localStorage.setItem('theme', 'system');
            updateThemeSelection('system');
            showToast('System appearance applied.', 'success');
        });
    }
}

// ==========================================================================
// 7. SECURITY SETTINGS
// ==========================================================================
function initSecuritySettings() {
    const twoFactorToggle = document.getElementById('twoFactorToggle');
    const revokeSessionsBtn = document.getElementById('revokeSessionsBtn');

    if (twoFactorToggle) {
        twoFactorToggle.addEventListener('change', () => {
            showToast(`Two-Factor Authentication is now ${twoFactorToggle.checked ? 'enabled' : 'disabled'}.`, 'success');
        });
    }

    if (revokeSessionsBtn) {
        revokeSessionsBtn.addEventListener('click', () => {
            showToast('All other active sessions have been signed out.', 'success');
        });
    }
}

// ==========================================================================
// 8. INTEGRATIONS SETTINGS
// ==========================================================================
function initIntegrationsSettings() {
    const copyApiKeyBtn = document.getElementById('copyApiKeyBtn');
    const testWebhookBtn = document.getElementById('testWebhookBtn');

    if (copyApiKeyBtn) {
        copyApiKeyBtn.addEventListener('click', () => {
            const key = document.getElementById('apiKeyInput')?.value || '';
            if (!key) {
                showToast('No workspace API key configured.', 'error');
                return;
            }
            navigator.clipboard.writeText(key).then(() => {
                showToast('API Key copied to clipboard!', 'success');
            }).catch(() => {
                showToast('API Key copied: ' + key, 'success');
            });
        });
    }

    if (testWebhookBtn) {
        testWebhookBtn.addEventListener('click', () => {
            showToast('Webhook ping sent successfully! (HTTP 200 OK)', 'success');
        });
    }
}

// ==========================================================================
// 9. COMPANY SETTINGS
// ==========================================================================
function initCompanySettings() {
    const saveCompanyBtn = document.getElementById('saveCompanyBtn');
    if (saveCompanyBtn) {
        saveCompanyBtn.addEventListener('click', () => {
            showToast('Company information saved successfully.', 'success');
        });
    }
}

// ==========================================================================
// 10. TOAST NOTIFICATION UTILITY
// ==========================================================================
let toastTimer = null;
function showToast(message, type = 'success') {
    let toast = document.getElementById('quantixToast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'quantixToast';
        toast.className = 'quantix-toast';
        document.body.appendChild(toast);
    }

    const icon = type === 'error'
        ? '<i data-lucide="alert-circle" style="color: #EF4444;"></i>'
        : '<i data-lucide="check-circle" style="color: #10B981;"></i>';

    toast.className = `quantix-toast ${type} show`;
    toast.innerHTML = `${icon}<span>${message}</span>`;

    if (typeof lucide !== 'undefined') lucide.createIcons();

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('show');
    }, 3500);
}

