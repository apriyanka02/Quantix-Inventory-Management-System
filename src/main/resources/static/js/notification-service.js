/**
 * Quantix Shared Notification Service
 * Single Source of Truth for Workspace-Scoped Notification Records & Badge Synchronization
 */

class NotificationService {
    constructor() {
        this.notifications = [];
        this.loaded = false;
        this.isDemo = false;
        this.DEMO_STATE_KEY = 'quantix_demo_notif_state_v1';
        this.bindEvents();
        this.ready = this.loadFromBackend();
    }

    getDemoState() {
        try {
            const raw = sessionStorage.getItem(this.DEMO_STATE_KEY);
            return raw ? JSON.parse(raw) : { readIds: [], dismissedIds: [], readAll: false, clearedAll: false };
        } catch (_) {
            return { readIds: [], dismissedIds: [], readAll: false, clearedAll: false };
        }
    }

    saveDemoState(state) {
        try {
            sessionStorage.setItem(this.DEMO_STATE_KEY, JSON.stringify(state));
        } catch (_) {}
    }

    applyDemoState(list) {
        const state = this.getDemoState();
        if (state.clearedAll) return [];
        const readSet = new Set(state.readIds || []);
        const dismissedSet = new Set(state.dismissedIds || []);
        return list
            .filter(n => !dismissedSet.has(n.id))
            .map(n => ({
                ...n,
                unread: (state.readAll || readSet.has(n.id)) ? false : !!n.unread
            }));
    }

    async loadFromBackend() {
        try {
            const [meRes, notifRes] = await Promise.all([
                fetch('/api/auth/me').catch(() => null),
                fetch('/api/notifications')
            ]);
            if (meRes && meRes.ok) {
                const me = await meRes.json();
                this.isDemo = !!(me && me.accountType && me.accountType.toUpperCase() === 'DEMO');
            }
            if (notifRes && notifRes.ok) {
                const data = await notifRes.json();
                if (Array.isArray(data)) {
                    this.notifications = this.isDemo ? this.applyDemoState(data) : data;
                    this.loaded = true;
                    this.syncBadges();
                    this.notifyChange();
                }
            }
        } catch (e) {
            console.error('Error loading notifications from backend', e);
        }
        return this.notifications;
    }

    async refresh() {
        return this.loadFromBackend();
    }

    getNotifications() {
        return [...this.notifications];
    }

    getUnreadCount() {
        return this.notifications.filter(n => n.unread).length;
    }

    saveNotifications(list) {
        this.notifications = [...list];
        if (this.isDemo) {
            this.saveDemoState({ readIds: [], dismissedIds: [], readAll: false, clearedAll: false });
        }
        this.syncBadges();
        this.notifyChange();
    }

    async markAsRead(id) {
        const found = this.notifications.find(n => n.id === id);
        if (found) {
            found.unread = false;
            if (this.isDemo) {
                const state = this.getDemoState();
                if (!state.readIds.includes(id)) state.readIds.push(id);
                this.saveDemoState(state);
            } else {
                await this.apiCall(`/api/notifications/${id}/read`, 'PUT');
            }
            this.syncBadges();
            this.notifyChange();
        }
    }

    async markAllAsRead() {
        this.notifications.forEach(n => n.unread = false);
        if (this.isDemo) {
            const state = this.getDemoState();
            state.readAll = true;
            this.saveDemoState(state);
        } else {
            await this.apiCall('/api/notifications/read-all', 'PUT');
        }
        this.syncBadges();
        this.notifyChange();
    }

    async deleteNotification(id) {
        this.notifications = this.notifications.filter(n => n.id !== id);
        if (this.isDemo) {
            const state = this.getDemoState();
            if (!state.dismissedIds.includes(id)) state.dismissedIds.push(id);
            this.saveDemoState(state);
        } else {
            await this.apiCall(`/api/notifications/${id}`, 'DELETE');
        }
        this.syncBadges();
        this.notifyChange();
    }

    async clearAll() {
        this.notifications = [];
        if (this.isDemo) {
            const state = this.getDemoState();
            state.clearedAll = true;
            this.saveDemoState(state);
        } else {
            await this.apiCall('/api/notifications', 'DELETE');
        }
        this.syncBadges();
        this.notifyChange();
    }

    async addNotification(notif) {
        if (!notif.id) {
            notif.id = Date.now();
        }
        notif.unread = true;
        if (this.isDemo) {
            this.notifications.unshift(notif);
        } else {
            const created = await this.apiCall('/api/notifications', 'POST', notif);
            if (created && created.id) notif = created;
            this.notifications.unshift(notif);
        }
        this.syncBadges();
        this.notifyChange();
    }

    syncBadges() {
        const count = this.getUnreadCount();

        // 1. Update Header Bell Badges
        document.querySelectorAll('.notif-badge, .notification-dot, #headerNotifBadge, #headerBadgeCount, #dropdownBadgeCount').forEach(badge => {
            if (count > 0) {
                badge.textContent = count;
                badge.style.display = badge.id === 'dropdownBadgeCount' ? 'inline-block' : 'flex';
            } else {
                badge.textContent = '0';
                if (badge.id === 'dropdownBadgeCount') {
                    badge.style.display = 'inline-block';
                } else {
                    badge.style.display = 'none';
                }
            }
        });

        // 2. Update Sidebar Notification Badge
        document.querySelectorAll('#sidebarNotifBadge, .sidebar-nav a[href*="notifications.html"] .badge').forEach(badge => {
            if (count > 0) {
                badge.textContent = count;
                badge.style.display = 'inline-block';
            } else {
                badge.textContent = '0';
                badge.style.display = 'none';
            }
        });
    }

    notifyChange() {
        window.dispatchEvent(new CustomEvent('quantix:notifications-updated', {
            detail: { unreadCount: this.getUnreadCount() }
        }));
    }

    bindEvents() {
        window.addEventListener('storage', (e) => {
            if (e.key === this.DEMO_STATE_KEY) {
                this.loadFromBackend();
            }
        });

        window.addEventListener('quantix:notifications-updated', () => {
            this.syncBadges();
        });

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.syncBadges());
        } else {
            this.syncBadges();
        }
    }

    async apiCall(url, method = 'GET', data = null) {
        try {
            const options = {
                method: method,
                headers: { 'Content-Type': 'application/json' }
            };
            if (data && (method === 'POST' || method === 'PUT')) {
                options.body = JSON.stringify(data);
            }
            const res = await fetch(url, options);
            if (res.ok && res.status !== 204) {
                return await res.json().catch(() => null);
            }
        } catch (e) {}
        return null;
    }
}

// Global Singleton Instance
window.QuantixNotifications = new NotificationService();
