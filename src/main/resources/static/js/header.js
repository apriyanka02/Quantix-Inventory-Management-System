/**
 * Quantix Standardized Header Engine
 * Dropdown Controls, Live Header Notification Dropdown & Synchronization
 */

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStandardizedHeader);
} else {
    initStandardizedHeader();
}

function initStandardizedHeader() {
    if (window.__QuantixHeaderBound) return;
    window.__QuantixHeaderBound = true;

    const notifBtn = document.getElementById('notifBtn');
    const notifDropdown = document.getElementById('notifDropdown');
    const profileBtn = document.getElementById('profileBtn');
    const profileDropdown = document.getElementById('profileDropdown');
    const markAllReadBtn = document.getElementById('headerMarkAllRead');

    // 1. Initial Badge & Notification Dropdown Render
    if (window.QuantixNotifications) {
        window.QuantixNotifications.syncBadges();
        renderHeaderNotificationList();
    }

    // 2. Notification Dropdown Toggle (single canonical handler)
    if (notifBtn && notifDropdown && notifBtn.dataset.headerBound !== '1') {
        notifBtn.dataset.headerBound = '1';
        notifBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (profileDropdown) profileDropdown.classList.remove('active');
            const isActive = notifDropdown.classList.contains('active');
            document.querySelectorAll('.dropdown-menu.active').forEach(d => {
                if (d !== notifDropdown) d.classList.remove('active');
            });
            notifDropdown.classList.toggle('active', !isActive);
            if (!isActive) {
                renderHeaderNotificationList();
            }
        });

        notifDropdown.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    }

    // 3. Profile Dropdown Toggle (single canonical handler)
    if (profileBtn && profileDropdown && profileBtn.dataset.headerBound !== '1') {
        profileBtn.dataset.headerBound = '1';
        profileBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (notifDropdown) notifDropdown.classList.remove('active');
            document.querySelectorAll('.dropdown-menu.active').forEach(d => {
                if (d !== profileDropdown) d.classList.remove('active');
            });
            profileDropdown.classList.toggle('active');
        });

        profileDropdown.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    }

    // 4. Close Dropdowns on Click Outside
    document.addEventListener('click', () => {
        if (notifDropdown) notifDropdown.classList.remove('active');
        if (profileDropdown) profileDropdown.classList.remove('active');
    });

    // 5. Mark All as Read in Dropdown
    if (markAllReadBtn) {
        markAllReadBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (window.QuantixNotifications) {
                window.QuantixNotifications.markAllAsRead();
                renderHeaderNotificationList();
            }
        });
    }

    // 6. Listen for changes in notifications
    window.addEventListener('quantix:notifications-updated', () => {
        renderHeaderNotificationList();
    });

    // 7. Render Lucide icons
    if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
        lucide.createIcons();
    }
}

/**
 * Render Latest 4-5 Notifications in Header Bell Dropdown
 */
function renderHeaderNotificationList() {
    const container = document.getElementById('headerNotifList');
    if (!container || !window.QuantixNotifications) return;

    const list = window.QuantixNotifications.getNotifications();
    const latestItems = list.slice(0, 5);

    if (latestItems.length === 0) {
        container.innerHTML = `
            <div style="padding: 24px 16px; text-align: center; color: #94A3B8; font-size: 12.5px;">
                <i data-lucide="bell-off" style="width: 28px; height: 28px; margin-bottom: 6px; display: inline-block;"></i>
                <div>No notifications available</div>
            </div>
        `;
        if (typeof lucide !== 'undefined') lucide.createIcons();
        return;
    }

    container.innerHTML = latestItems.map(item => {
        const unreadClass = item.unread ? 'unread' : '';
        const priorityUpper = item.priority ? item.priority.charAt(0).toUpperCase() + item.priority.slice(1) : '';

        return `
            <div class="dropdown-notif-item ${unreadClass}" data-id="${item.id}">
                <div class="dropdown-notif-icon ${item.color || 'blue'}">
                    <i data-lucide="${item.icon || 'bell'}"></i>
                </div>
                <div class="dropdown-notif-content">
                    <div class="dropdown-notif-title">${item.title}</div>
                    <div class="dropdown-notif-desc">${item.description}</div>
                    <div class="dropdown-notif-meta">
                        <span>${item.time}</span>
                        <span class="dropdown-notif-priority ${item.priority}">${priorityUpper}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    container.querySelectorAll('.dropdown-notif-item').forEach(itemEl => {
        itemEl.addEventListener('click', async () => {
            const id = parseInt(itemEl.getAttribute('data-id'), 10);
            if (window.QuantixNotifications) {
                await window.QuantixNotifications.markAsRead(id);
            }
            window.location.href = 'notifications.html';
        });
    });

    if (typeof lucide !== 'undefined') lucide.createIcons();
}
