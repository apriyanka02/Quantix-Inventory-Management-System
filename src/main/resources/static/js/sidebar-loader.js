
const SIDEBAR_HTML = `
<aside class="sidebar">
    <div class="sidebar-logo">
        <div class="logo-icon"><i data-lucide="layers"></i></div>
        <div class="logo-text">
            <h1>Quantix</h1>
            <span>Inventory Management</span>
        </div>
    </div>
    <nav class="sidebar-nav">
        <a href="dashboard.html" class="nav-item">
            <i data-lucide="home"></i> <span>Dashboard</span>
        </a>
        <div class="nav-item-group" data-group="products">
            <a href="products.html" class="nav-item">
                <i data-lucide="box"></i> <span>Products</span>
                <i data-lucide="chevron-right" class="group-chevron" style="margin-left: auto; width: 16px; height: 16px;"></i>
            </a>
            <div class="submenu">
                <a href="products.html" class="submenu-item">All Products</a>
                <a href="categories.html" class="submenu-item">Categories</a>
                <a href="brands.html" class="submenu-item">Brands</a>
            </div>
            <div class="submenu-divider"></div>
        </div>
        <div class="nav-item-group" data-group="inventory">
            <a href="inventory.html" class="nav-item">
                <i data-lucide="briefcase"></i> <span>Inventory</span>
                <i data-lucide="chevron-right" class="group-chevron" style="margin-left: auto; width: 16px; height: 16px;"></i>
            </a>
            <div class="submenu">
                <a href="inventory.html" class="submenu-item">Overview</a>
                <a href="/stock.html" class="submenu-item">Stock</a>
                <a href="/stock-movements.html?v=2" class="submenu-item">Stock Movements</a>
                <a href="/warehouses.html" class="submenu-item">Warehouses</a>
                <a href="/suppliers.html" class="submenu-item">Suppliers</a>
                <a href="/purchase-orders.html" class="submenu-item">Purchase Orders</a>
                <a href="/stock-transfers.html" class="submenu-item">Stock Transfers</a>
                <a href="adjustments.html" class="submenu-item">Adjustments</a>
            </div>
            <div class="submenu-divider"></div>
        </div>
        <a href="sales.html" class="nav-item">
            <i data-lucide="line-chart"></i> <span>Sales</span>
        </a>
        <a href="reports.html" class="nav-item">
            <i data-lucide="file-bar-chart-2"></i> <span>Reports</span>
        </a>
        <a href="forecasting.html" class="nav-item">
            <i data-lucide="trending-up"></i> <span>Forecasting</span>
            <span class="badge ai-badge">AI</span>
        </a>
        <a href="notifications.html" class="nav-item">
            <i data-lucide="bell"></i> <span>Notifications</span>
            <span class="badge sidebar-notif-badge" id="sidebarNotifBadge" style="background: #ee5d50; color: white; border-radius: 12px; padding: 2px 8px; font-size: 11px; margin-left: auto;">0</span>
        </a>
        <a href="settings.html" class="nav-item">
            <i data-lucide="settings"></i> <span>Settings</span>
        </a>
    </nav>
    <div class="sidebar-user-wrapper" style="position: relative; margin-top: auto;">
        <div id="sidebarUserMenu" style="display: none; position: absolute; bottom: calc(100% + 10px); left: 0; right: 0; background: #132145; border: 1px solid rgba(255,255,255,0.14); border-radius: 14px; padding: 8px; box-shadow: 0 12px 28px rgba(0,0,0,0.35); z-index: 1200;">
            <div id="sidebarAccountRoleBadge" style="font-size: 11px; font-weight: 600; color: #94a3b8; padding: 6px 10px; border-bottom: 1px solid rgba(255,255,255,0.08); margin-bottom: 4px;">Customer Workspace</div>
            <a href="settings.html" style="display: flex; align-items: center; gap: 8px; padding: 8px 10px; color: #e2e8f0; text-decoration: none; font-size: 13px; border-radius: 8px;" onmouseover="this.style.background='rgba(255,255,255,0.08)'" onmouseout="this.style.background='transparent'">
                <i class="fa-solid fa-gear" style="width: 14px;"></i> <span>Account Settings</span>
            </a>
            <button type="button" id="sidebarLogoutBtn" class="logout-btn" style="width: 100%; display: flex; align-items: center; gap: 8px; padding: 8px 10px; color: #f87171; background: transparent; border: none; font-size: 13px; border-radius: 8px; cursor: pointer; font-family: inherit; text-align: left;" onmouseover="this.style.background='rgba(239,68,68,0.12)'" onmouseout="this.style.background='transparent'">
                <i class="fa-solid fa-arrow-right-from-bracket" style="width: 14px;"></i> <span>Logout</span>
            </button>
        </div>
        <div class="sidebar-user" id="sidebarUserBtn" role="button" tabindex="0" title="Account options">
            <img src="https://ui-avatars.com/api/?name=Admin&background=0D1630&color=fff" alt="User">
            <div class="user-info">
                <span class="user-name">Admin</span>
                <span class="user-email">admin@quantix.com</span>
            </div>
            <i data-lucide="chevron-down" class="user-chevron"></i>
        </div>
    </div>
</aside>
`;

document.addEventListener("DOMContentLoaded", () => {
    const container = document.getElementById('sidebar-container');
    if (!container) return;

    // Inject Sidebar CSS
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/css/sidebar.css?v=' + new Date().getTime();
    document.head.appendChild(link);

    // Inject Standardized Header CSS if not present
    if (!document.querySelector('link[href*="header.css"]')) {
        const headerCss = document.createElement('link');
        headerCss.rel = 'stylesheet';
        headerCss.href = '/css/header.css?v=' + new Date().getTime();
        document.head.appendChild(headerCss);
    }

    // Inject Font Awesome if not present
    if (!document.querySelector('link[href*="font-awesome"]')) {
        const faLink = document.createElement('link');
        faLink.rel = 'stylesheet';
        faLink.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css';
        document.head.appendChild(faLink);
    }

    // Inject CSV Export Utility if not present
    if (!window.QuantixCSV && !document.querySelector('script[src*="csv-export.js"]')) {
        const csvScript = document.createElement('script');
        csvScript.src = '/js/csv-export.js?v=1';
        csvScript.async = false;
        document.head.appendChild(csvScript);
    }

    // Inject Notification Service if not present
    if (!window.QuantixNotifications && !document.querySelector('script[src*="notification-service.js"]')) {
        const notifScript = document.createElement('script');
        notifScript.src = '/js/notification-service.js?v=103';
        notifScript.async = false;
        notifScript.onload = () => {
            if (window.QuantixNotifications) {
                window.QuantixNotifications.syncBadges();
                window.dispatchEvent(new CustomEvent('quantix:notifications-updated'));
            }
        };
        document.head.appendChild(notifScript);
    }

    // Inject Header JS if not present
    if (!document.querySelector('script[src*="header.js"]')) {
        const headerScript = document.createElement('script');
        headerScript.src = '/js/header.js?v=103';
        headerScript.async = false;
        document.head.appendChild(headerScript);
    }

    // Inject HTML
    container.outerHTML = SIDEBAR_HTML;

    // Determine Active Page BEFORE Lucide renders chevrons
    const currentPath = window.location.pathname.toLowerCase();
    let filename = currentPath.split('/').pop();
    if (!filename || filename === '') filename = 'dashboard.html';
    const routeAliases = { 'add-product.html': 'products.html' };
    const matchFilename = routeAliases[filename] || filename;

    const cleanTarget = (href) => (href || '').replace(/^\//, '').split('?')[0].toLowerCase();

    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.classList.remove('active');
        if (cleanTarget(item.getAttribute('href')) === matchFilename) {
            item.classList.add('active');
        }
    });

    const subItems = document.querySelectorAll('.submenu-item');
    subItems.forEach(item => {
        item.classList.remove('active');
        if (cleanTarget(item.getAttribute('href')) === matchFilename) {
            item.classList.add('active');
            const group = item.closest('.nav-item-group');
            if (group) {
                group.classList.add('active');
                const parentLink = group.querySelector('.nav-item');
                if (parentLink) parentLink.classList.add('active');
                const chevron = group.querySelector('.group-chevron');
                if (chevron) chevron.setAttribute('data-lucide', 'chevron-down');
            }
        }
    });

    // Sync notification badges
    if (window.QuantixNotifications) {
        window.QuantixNotifications.syncBadges();
    }

    // Render Icons
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    } else {
        const lucideScript = document.createElement('script');
        lucideScript.src = "https://unpkg.com/lucide@latest";
        lucideScript.onload = () => lucide.createIcons();
        document.head.appendChild(lucideScript);
    }

    // Canonical Theme Toggle Logic
    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) {
        if (localStorage.getItem('theme') === 'dark') {
            document.body.setAttribute('data-theme', 'dark');
            document.documentElement.setAttribute('data-theme', 'dark');
            themeBtn.innerHTML = '<i data-lucide="moon" id="themeIcon"></i>';
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        themeBtn.addEventListener('click', () => {
            const currentTheme = document.body.getAttribute('data-theme');
            const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
            if (nextTheme === 'light') {
                document.body.removeAttribute('data-theme');
                document.documentElement.removeAttribute('data-theme');
                themeBtn.innerHTML = '<i data-lucide="sun" id="themeIcon"></i>';
                localStorage.setItem('theme', 'light');
            } else {
                document.body.setAttribute('data-theme', 'dark');
                document.documentElement.setAttribute('data-theme', 'dark');
                themeBtn.innerHTML = '<i data-lucide="moon" id="themeIcon"></i>';
                localStorage.setItem('theme', 'dark');
            }
            if (typeof lucide !== 'undefined') lucide.createIcons();
            window.dispatchEvent(new CustomEvent('quantix:theme-changed', { detail: { theme: nextTheme } }));
        });
    }

    // Sidebar user card interactive menu
    const sidebarUserBtn = document.getElementById('sidebarUserBtn');
    const sidebarUserMenu = document.getElementById('sidebarUserMenu');
    if (sidebarUserBtn && sidebarUserMenu) {
        const toggleSidebarUserMenu = (e) => {
            e.stopPropagation();
            const isOpen = sidebarUserMenu.style.display === 'block';
            sidebarUserMenu.style.display = isOpen ? 'none' : 'block';
        };
        sidebarUserBtn.addEventListener('click', toggleSidebarUserMenu);
        sidebarUserBtn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleSidebarUserMenu(e);
            }
        });
        sidebarUserMenu.addEventListener('click', (e) => e.stopPropagation());
        document.addEventListener('click', () => {
            sidebarUserMenu.style.display = 'none';
        });
    }

    // Fetch and bind authenticated user session
    fetch('/api/auth/me')
        .then(res => res.json())
        .then(user => {
            if (user && user.authenticated) {
                // Update sidebar user info
                const nameEl = document.querySelector('.sidebar-user .user-name');
                const emailEl = document.querySelector('.sidebar-user .user-email');
                const imgEl = document.querySelector('.sidebar-user img');
                const roleBadge = document.getElementById('sidebarAccountRoleBadge');
                if (nameEl && user.name) nameEl.textContent = user.name;
                if (emailEl && user.email) emailEl.textContent = user.email;
                if (imgEl && user.name) {
                    imgEl.src = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(user.name) + '&background=0D1630&color=fff';
                }

                // Update header user info
                const headerProfileText = document.querySelector('#profileBtn span');
                if (headerProfileText && user.name) {
                    headerProfileText.textContent = user.name;
                }

                // If DEMO account, render clear demo indicator
                if (user.accountType === 'DEMO') {
                    if (roleBadge) {
                        roleBadge.style.color = '#fbbf24';
                        roleBadge.textContent = 'Demo Account (Read-Only)';
                    }
                    // 1. Add DEMO pill in sidebar next to user name
                    if (nameEl && !document.getElementById('sidebarDemoBadge')) {
                        const demoBadge = document.createElement('span');
                        demoBadge.id = 'sidebarDemoBadge';
                        demoBadge.style.cssText = 'background: rgba(245, 158, 11, 0.2); color: #f59e0b; padding: 1px 5px; border-radius: 4px; font-size: 9.5px; font-weight: 700; margin-left: 6px; border: 1px solid rgba(245, 158, 11, 0.35); vertical-align: middle;';
                        demoBadge.textContent = 'DEMO';
                        nameEl.appendChild(demoBadge);
                    }

                    // 2. Add Demo Account pill in header before profile button
                    const headerActions = document.querySelector('.header-actions, .header-right');
                    const profileWrap = document.querySelector('.profile-wrapper, .profile-dropdown-wrapper');
                    if (headerActions && !document.getElementById('headerDemoIndicator')) {
                        const demoPill = document.createElement('div');
                        demoPill.id = 'headerDemoIndicator';
                        demoPill.className = 'demo-account-indicator-pill';
                        demoPill.style.cssText = 'display: inline-flex; align-items: center; gap: 6px; background: rgba(245, 158, 11, 0.12); color: #d97706; border: 1px solid rgba(245, 158, 11, 0.35); padding: 5px 12px; border-radius: 20px; font-size: 11.5px; font-weight: 600; margin-right: 4px; white-space: nowrap;';
                        demoPill.innerHTML = '<i class="fa-solid fa-eye" style="font-size: 11px;"></i> <span>Demo Mode (Read-Only)</span>';
                        if (profileWrap) {
                            headerActions.insertBefore(demoPill, profileWrap);
                        } else {
                            headerActions.appendChild(demoPill);
                        }
                    }
                } else if (roleBadge) {
                    roleBadge.textContent = 'Customer Workspace';
                }
            } else {
                // Not authenticated: if viewing a protected page, redirect to login
                const path = window.location.pathname.toLowerCase();
                if (!path.endsWith('login.html') && !path.endsWith('register.html') && path !== '/' && !path.endsWith('index.html')) {
                    window.location.href = '/login.html';
                }
            }
        })
        .catch(() => {});

    // Intercept Logout clicks to terminate session properly
    document.addEventListener('click', async (e) => {
        const logoutTarget = e.target.closest('a[href*="login.html"], .logout-btn, a[href*="/logout"]');
        if (logoutTarget && (logoutTarget.textContent.toLowerCase().includes('logout') || logoutTarget.classList.contains('logout-btn'))) {
            e.preventDefault();
            try {
                await fetch('/api/auth/logout', { method: 'POST' });
            } catch (err) {}
            window.location.href = '/login.html';
        }
    });
});
