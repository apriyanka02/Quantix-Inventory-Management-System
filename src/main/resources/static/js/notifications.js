/**
 * Quantix Notifications Engine
 * Pixel-Perfect Interactive Notification Center, Filtering, Priority Tagging, Live Actions & Modals
 */

// Global Notifications State (loaded via /api/notifications through QuantixNotifications)
let notificationsData = [];

// Active Filter States
let currentTab = 'all';
let currentPriority = 'all';
let searchQuery = '';
let activeModalNotif = null;
let lastClearedBackup = null;

// Initialize on DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNotificationsEngine);
} else {
    initNotificationsEngine();
}

/**
 * Main Initialization Entry Point
 */
function initNotificationsEngine() {
    if (window.QuantixNotifications) {
        notificationsData = window.QuantixNotifications.getNotifications();
    }
    renderNotifications();
    updateCountsAndBadges();
    initLucideIcons();
    setupDropdownHandlers();
    setupTabs();
    setupSearchFilter();
    setupPriorityFilter();
    setupSummaryTileShortcuts();
    setupQuickActions();
    setupDetailModal();
    setupSettingsModal();
    setupExportCsv();

    window.addEventListener('quantix:notifications-updated', () => {
        if (window.QuantixNotifications) {
            notificationsData = window.QuantixNotifications.getNotifications();
            renderNotifications();
            updateCountsAndBadges();
        }
    });
}

/**
 * Safe Lucide Icon Renderer
 */
function initLucideIcons() {
    if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
        lucide.createIcons();
    }
}

/**
 * Render the Notifications List Based on Filters & Search
 */
function renderNotifications() {
    const listContainer = document.getElementById('notificationsList');
    const titleEl = document.getElementById('notifListTitle');
    if (!listContainer) return;

    // Filter Logic
    const filtered = notificationsData.filter(item => {
        // Tab Filter
        const matchesTab = (currentTab === 'all') || (item.category === currentTab);

        // Priority Dropdown Filter
        const matchesPriority = (currentPriority === 'all') || (item.priority.toLowerCase() === currentPriority.toLowerCase());

        // Search Filter
        const matchesSearch = !searchQuery ||
            item.title.toLowerCase().includes(searchQuery) ||
            item.description.toLowerCase().includes(searchQuery) ||
            item.category.toLowerCase().includes(searchQuery) ||
            item.priority.toLowerCase().includes(searchQuery);

        return matchesTab && matchesPriority && matchesSearch;
    });

    // Update Header Count
    if (titleEl) {
        titleEl.textContent = `Notifications (${filtered.length})`;
    }

    // Empty State
    if (filtered.length === 0) {
        listContainer.innerHTML = `
            <div class="notif-empty-state">
                <i data-lucide="bell-off"></i>
                <div class="empty-state-title">No notifications found</div>
                <div class="empty-state-desc">There are no notifications matching your active filters or search terms.</div>
            </div>
        `;
        initLucideIcons();
        return;
    }

    // Render Cards
    listContainer.innerHTML = filtered.map(item => {
        const priorityLabel = capitalizeFirst(item.priority);
        const unreadClass = item.unread ? 'unread' : '';

        return `
            <div class="notif-item ${unreadClass}" data-id="${item.id}">
                <div class="notif-item-left">
                    <div class="notif-icon-box ${item.color}">
                        <i data-lucide="${item.icon}"></i>
                    </div>
                    <div class="notif-content-wrap">
                        <div class="notif-item-title">${item.title}</div>
                        <div class="notif-item-desc">${item.description}</div>
                    </div>
                </div>
                <div class="notif-item-right">
                    <span class="notif-timestamp">${item.time}</span>
                    <span class="notif-badge-pill ${item.priority}">${priorityLabel}</span>
                    <i data-lucide="chevron-right" class="notif-chevron"></i>
                </div>
            </div>
        `;
    }).join('');

    // Reattach Click Event to Open Detail Modal
    document.querySelectorAll('.notif-item').forEach(el => {
        el.addEventListener('click', () => {
            const id = parseInt(el.getAttribute('data-id'), 10);
            openDetailModal(id);
        });
    });

    initLucideIcons();
}

/**
 * Update All Counter Badges Across the Page
 */
function updateCountsAndBadges() {
    const totalCount = notificationsData.length;
    const alertsCount = notificationsData.filter(n => n.category === 'alerts').length;
    const infoCount = notificationsData.filter(n => n.category === 'info').length;
    const activitiesCount = notificationsData.filter(n => n.category === 'activities').length;
    const unreadCount = notificationsData.filter(n => n.unread).length;

    // Header Badges reflect consistent unread count
    setText('headerBadgeCount', unreadCount);
    setText('dropdownBadgeCount', unreadCount);

    // Subbar Tab Badges
    setText('pillCountAll', totalCount);
    setText('pillCountAlerts', alertsCount);
    setText('pillCountInfo', infoCount);
    setText('pillCountActivities', activitiesCount);

    // Summary Tiles
    setText('sumTotalCount', totalCount);
    setText('sumAlertsCount', alertsCount);
    setText('sumInfoCount', infoCount);
    setText('sumActivitiesCount', activitiesCount);

    // Card Header Unread Indicator
    const unreadText = document.getElementById('unreadStatusText');
    const unreadDot = document.querySelector('.unread-dot');
    if (unreadText) {
        unreadText.textContent = unreadCount > 0 ? `${unreadCount} unread` : 'All read';
    }
    if (unreadDot) {
        unreadDot.style.background = unreadCount > 0 ? '#3B5BFF' : '#10B981';
    }
}

function setText(elementId, val) {
    const el = document.getElementById(elementId);
    if (el) el.textContent = val;
}

function capitalizeFirst(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Setup Dropdown Menus and Click Outside
 */
function setupDropdownHandlers() {
    // header.js handles #notifBtn and #profileBtn dropdowns; keep #headerFilterBtn local
    const pairs = [
        { btn: 'headerFilterBtn', menu: 'headerFilterDropdown' }
    ];

    pairs.forEach(({ btn, menu }) => {
        const btnEl = document.getElementById(btn);
        const menuEl = document.getElementById(menu);
        if (!btnEl || !menuEl) return;

        btnEl.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = menuEl.classList.contains('active');

            // Close other dropdowns
            document.querySelectorAll('.custom-dropdown-box').forEach(el => {
                if (el !== menuEl) el.classList.remove('active');
            });

            menuEl.classList.toggle('active', !isOpen);
        });

        menuEl.addEventListener('click', (e) => e.stopPropagation());
    });

    document.addEventListener('click', () => {
        document.querySelectorAll('.custom-dropdown-box').forEach(el => el.classList.remove('active'));
    });

    // Mark All Read from Dropdown
    document.getElementById('markAllReadDropdown')?.addEventListener('click', () => {
        markAllAsRead();
        document.getElementById('notifDropdown')?.classList.remove('active');
    });
}

/**
 * Setup Filter Tabs (All, Alerts, Info, Activities)
 */
function setupTabs() {
    const tabBtns = document.querySelectorAll('.notif-tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            currentTab = btn.getAttribute('data-tab') || 'all';
            renderNotifications();
        });
    });
}

/**
 * Setup Realtime Search Filter
 */
function setupSearchFilter() {
    const searchInput = document.getElementById('notifSearchInput');
    const clearBtn = document.getElementById('clearSearchBtn');

    if (!searchInput) return;

    searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value.toLowerCase().trim();
        if (clearBtn) {
            clearBtn.style.display = searchQuery.length > 0 ? 'block' : 'none';
        }
        renderNotifications();
    });

    clearBtn?.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearBtn.style.display = 'none';
        renderNotifications();
        searchInput.focus();
    });
}

/**
 * Setup Priority Filter in Header Dropdown
 */
function setupPriorityFilter() {
    const items = document.querySelectorAll('#headerFilterDropdown .custom-dropdown-item');
    const resetBtn = document.getElementById('resetFilterBtn');

    items.forEach(item => {
        item.addEventListener('click', () => {
            items.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            currentPriority = item.getAttribute('data-priority') || 'all';
            document.getElementById('headerFilterDropdown')?.classList.remove('active');

            renderNotifications();
            showToast(`Priority filter set to: ${item.textContent.trim()}`);
        });
    });

    resetBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        items.forEach(i => i.classList.remove('active'));
        document.querySelector('#headerFilterDropdown [data-priority="all"]')?.classList.add('active');
        currentPriority = 'all';
        document.getElementById('headerFilterDropdown')?.classList.remove('active');

        renderNotifications();
        showToast('Priority filter reset to all');
    });
}

/**
 * Setup 2x2 Summary Tile Shortcuts
 */
function setupSummaryTileShortcuts() {
    const tiles = document.querySelectorAll('.summary-tile');
    tiles.forEach(tile => {
        tile.addEventListener('click', () => {
            const targetFilter = tile.getAttribute('data-filter');
            if (!targetFilter) return;

            // Activate matching tab
            const tabBtn = document.querySelector(`.notif-tab-btn[data-tab="${targetFilter}"]`);
            if (tabBtn) {
                document.querySelectorAll('.notif-tab-btn').forEach(b => b.classList.remove('active'));
                tabBtn.classList.add('active');
                currentTab = targetFilter;
                renderNotifications();
                showToast(`Filtered by ${capitalizeFirst(targetFilter)}`);
            }
        });
    });
}

/**
 * Setup Quick Actions & Subbar Buttons
 */
function setupQuickActions() {
    // 1. Mark All As Read
    document.getElementById('markAllReadBtn')?.addEventListener('click', markAllAsRead);
    document.getElementById('quickMarkRead')?.addEventListener('click', markAllAsRead);

    // 2. Clear All Notifications
    document.getElementById('clearAllNotifsBtn')?.addEventListener('click', clearAllNotifications);
    document.getElementById('quickClearAll')?.addEventListener('click', clearAllNotifications);

    // 3. Notification Settings
    document.getElementById('quickSettings')?.addEventListener('click', openSettingsModal);
}

function markAllAsRead() {
    if (window.QuantixNotifications) {
        window.QuantixNotifications.markAllAsRead();
        notificationsData = window.QuantixNotifications.getNotifications();
    } else {
        notificationsData.forEach(n => n.unread = false);
    }
    renderNotifications();
    updateCountsAndBadges();
    showToast('All notifications marked as read');
}

function clearAllNotifications() {
    if (notificationsData.length === 0) {
        showToast('Notification center is already empty');
        return;
    }

    lastClearedBackup = [...notificationsData];
    if (window.QuantixNotifications) {
        window.QuantixNotifications.clearAll();
        notificationsData = [];
    } else {
        notificationsData = [];
    }
    renderNotifications();
    updateCountsAndBadges();
    showToast('All notifications cleared. Click here to undo.', 4000, () => {
        if (lastClearedBackup) {
            notificationsData = [...lastClearedBackup];
            if (window.QuantixNotifications) {
                window.QuantixNotifications.saveNotifications(notificationsData);
            }
            lastClearedBackup = null;
            renderNotifications();
            updateCountsAndBadges();
            showToast('Notifications restored!');
        }
    });
}

/**
 * Setup Notification Detail Modal
 */
function setupDetailModal() {
    const modal = document.getElementById('notifDetailModal');
    const closeBtn = document.getElementById('closeDetailModalBtn');
    const deleteBtn = document.getElementById('modalDeleteBtn');
    const actionBtn = document.getElementById('modalActionBtn');

    closeBtn?.addEventListener('click', () => modal?.classList.remove('active'));
    modal?.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('active');
    });

    deleteBtn?.addEventListener('click', () => {
        if (!activeModalNotif) return;
        if (window.QuantixNotifications) {
            window.QuantixNotifications.deleteNotification(activeModalNotif.id);
            notificationsData = window.QuantixNotifications.getNotifications();
        } else {
            notificationsData = notificationsData.filter(n => n.id !== activeModalNotif.id);
        }
        modal?.classList.remove('active');
        renderNotifications();
        updateCountsAndBadges();
        showToast(`Deleted "${activeModalNotif.title}"`);
    });

    actionBtn?.addEventListener('click', () => {
        if (!activeModalNotif) return;
        modal?.classList.remove('active');
        if (activeModalNotif.actionUrl) {
            window.location.href = activeModalNotif.actionUrl;
        }
    });
}

function openDetailModal(id) {
    const item = notificationsData.find(n => n.id === id);
    if (!item) return;

    activeModalNotif = item;
    if (window.QuantixNotifications) {
        window.QuantixNotifications.markAsRead(id);
        notificationsData = window.QuantixNotifications.getNotifications();
    } else {
        item.unread = false;
    }
    renderNotifications();
    updateCountsAndBadges();

    const modal = document.getElementById('notifDetailModal');
    const typeIcon = document.getElementById('modalTypeIcon');
    const titleEl = document.getElementById('modalTitle');
    const timeEl = document.getElementById('modalTime');
    const catEl = document.getElementById('modalCategory');
    const priorityEl = document.getElementById('modalPriority');
    const descEl = document.getElementById('modalDescription');
    const actionBtn = document.getElementById('modalActionBtn');

    if (typeIcon) {
        typeIcon.className = `modal-type-icon ${item.color}`;
        typeIcon.innerHTML = `<i data-lucide="${item.icon}"></i>`;
    }
    if (titleEl) titleEl.textContent = item.title;
    if (timeEl) timeEl.textContent = item.time;
    if (catEl) catEl.textContent = capitalizeFirst(item.category);

    if (priorityEl) {
        priorityEl.textContent = capitalizeFirst(item.priority);
        priorityEl.className = `modal-badge-priority ${item.priority}`;
    }

    if (descEl) descEl.textContent = item.description;
    if (actionBtn) actionBtn.textContent = `${item.actionText || 'Take Action'} →`;

    initLucideIcons();
    modal?.classList.add('active');
}

/**
 * Setup Notification Settings Modal
 */
function setupSettingsModal() {
    const modal = document.getElementById('notifSettingsModal');
    const closeBtn = document.getElementById('closeSettingsModalBtn');
    const cancelBtn = document.getElementById('cancelSettingsBtn');
    const saveBtn = document.getElementById('saveSettingsBtn');

    closeBtn?.addEventListener('click', () => modal?.classList.remove('active'));
    cancelBtn?.addEventListener('click', () => modal?.classList.remove('active'));
    modal?.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('active');
    });

    saveBtn?.addEventListener('click', () => {
        modal?.classList.remove('active');
        showToast('Notification preferences saved successfully!');
    });
}

function openSettingsModal() {
    const modal = document.getElementById('notifSettingsModal');
    modal?.classList.add('active');
}

/**
 * Setup Export to CSV
 */
function setupExportCsv() {
    const doExport = () => {
        const filtered = notificationsData.filter(item => {
            const matchesTab = (currentTab === 'all') || (item.category === currentTab);
            const matchesPriority = (currentPriority === 'all') || ((item.priority || '').toLowerCase() === currentPriority.toLowerCase());
            const matchesSearch = !searchQuery ||
                (item.title || '').toLowerCase().includes(searchQuery) ||
                (item.description || '').toLowerCase().includes(searchQuery) ||
                (item.category || '').toLowerCase().includes(searchQuery) ||
                (item.priority || '').toLowerCase().includes(searchQuery);
            return matchesTab && matchesPriority && matchesSearch;
        });

        const rows = filtered.map(n => [
            n.id,
            n.title || '',
            n.description || '',
            capitalizeFirst(n.category || ''),
            capitalizeFirst(n.priority || ''),
            n.time || '',
            n.unread ? 'Unread' : 'Read'
        ]);

        const filename = `quantix_notifications_${new Date().toISOString().slice(0, 10)}.csv`;
        const headers = ['ID', 'Title', 'Description', 'Category', 'Priority', 'Time', 'Status'];

        if (window.QuantixCSV) {
            window.QuantixCSV.exportRows(filename, headers, rows, {
                onEmpty: () => showToast('No notifications to export'),
                onSuccess: () => showToast('Exported notifications CSV successfully!')
            });
        } else {
            if (rows.length === 0) { showToast('No notifications to export'); return; }
            const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
            const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(esc).join(',')).join('\r\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            showToast('Exported notifications CSV successfully!');
        }
    };

    document.getElementById('exportNotifBtn')?.addEventListener('click', doExport);
    document.getElementById('downloadBtn')?.addEventListener('click', doExport);
}

/**
 * High-End Toast Notification Helper with Click Callback
 */
let toastTimeout = null;
function showToast(message, duration = 3000, onClick = null) {
    const toast = document.getElementById('notifToast');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('show');
    toast.style.pointerEvents = onClick ? 'auto' : 'none';
    toast.style.cursor = onClick ? 'pointer' : 'default';

    if (onClick) {
        toast.onclick = () => {
            onClick();
            toast.classList.remove('show');
            toast.onclick = null;
        };
    } else {
        toast.onclick = null;
    }

    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
        toast.onclick = null;
    }, duration);
}

