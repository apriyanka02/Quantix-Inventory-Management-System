document.addEventListener('DOMContentLoaded', () => {
    // Initialize icons
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    let livePOs = [];

    async function loadBackendPOs() {
        const tbody = document.getElementById('poTableBody');
        if (!tbody) return;

        try {
            const [res, prodRes, whRes, supRes] = await Promise.all([
                fetch('/api/purchase-orders'),
                fetch('/api/products').catch(() => null),
                fetch('/api/warehouses').catch(() => null),
                fetch('/api/suppliers').catch(() => null)
            ]);
            if (res.ok) {
                livePOs = await res.json();
            }
            if (prodRes && prodRes.ok) {
                const prods = await prodRes.json();
                const dl = document.getElementById('poProductOptions');
                if (dl && Array.isArray(prods)) {
                    dl.innerHTML = prods.map(p => `<option value="${p.name}">`).join('');
                }
            }
            if (whRes && whRes.ok) {
                const whs = await whRes.json();
                const whSel = document.getElementById('poWarehouseInput');
                if (whSel && Array.isArray(whs) && whs.length > 0) {
                    whSel.innerHTML = whs.map(w => `<option value="${w.name}">${w.name}</option>`).join('');
                }
            }
            if (supRes && supRes.ok) {
                const sups = await supRes.json();
                const supFilter = document.getElementById('supplierFilter');
                if (supFilter && Array.isArray(sups) && sups.length > 0) {
                    const currentVal = supFilter.value;
                    supFilter.innerHTML = '<option>All Suppliers</option>' + sups.map(s => `<option>${s.name}</option>`).join('');
                    if (currentVal) supFilter.value = currentVal;
                }
            }
        } catch (e) {
            console.error('Failed to load purchase orders', e);
        }

        // Summary cards
        const cards = document.querySelectorAll('.summary-cards .card-value');
        if (cards && cards.length >= 4) {
            cards[0].textContent = livePOs.length;
            cards[1].textContent = livePOs.filter(p => p.status === 'Pending').length;
            cards[2].textContent = livePOs.filter(p => p.status === 'Received').length;
            
            let totalVal = 0;
            livePOs.forEach(p => {
                const num = typeof p.totalAmount === 'number' ? p.totalAmount : (parseFloat(String(p.totalAmount || '0').replace(/[^0-9.]/g, '')) || 0);
                totalVal += num;
            });
            cards[3].innerHTML = `&#8377;${totalVal.toLocaleString('en-IN')}`;
        }

        const pagText = document.getElementById('paginationControls')?.previousElementSibling;
        if (pagText) {
            pagText.innerHTML = livePOs.length > 0
                ? `Showing <span style="font-weight:600; color:#0f172a;">1</span> to <span style="font-weight:600; color:#0f172a;">${livePOs.length}</span> of <span style="font-weight:600; color:#0f172a;">${livePOs.length}</span> entries`
                : `Showing <span style="font-weight:600; color:#0f172a;">0</span> to <span style="font-weight:600; color:#0f172a;">0</span> of <span style="font-weight:600; color:#0f172a;">0</span> entries`;
        }

        if (livePOs.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 48px 20px; color: #64748B; font-size: 13.5px;">
                        <i class="fa-solid fa-file-invoice" style="font-size: 32px; color: #CBD5E1; margin-bottom: 10px; display: block;"></i>
                        No purchase orders recorded yet.<br>
                        Click <strong>New Purchase Order</strong> to generate your first PO.
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        livePOs.forEach(item => {
            let statusClass = 'status-pending';
            if (item.status === 'Received') statusClass = 'status-received';
            if (item.status === 'Cancelled') statusClass = 'status-cancelled';

            const amtNum = typeof item.totalAmount === 'number' ? item.totalAmount : (parseFloat(String(item.totalAmount || '0').replace(/[^0-9.]/g, '')) || 0);
            const amtFormatted = '₹' + amtNum.toLocaleString('en-IN');

            html += `
                <tr data-id="${item.id}" data-product="${item.productName || ''}" data-warehouse="${item.warehouse || 'Main Warehouse'}" style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 16px; color: #475569; font-size: 13px;">${item.poNumber || '-'}</td>
                    <td style="padding: 16px; color: #475569; font-size: 13px;">${item.supplier || '-'}</td>
                    <td style="padding: 16px; color: #475569; font-size: 13px;">${item.orderDate || '-'}</td>
                    <td style="padding: 16px; color: #475569; font-size: 13px;">${item.expectedDelivery || '-'}</td>
                    <td style="padding: 16px; color: #475569; font-size: 13px;">${item.itemsCount || 1}</td>
                    <td style="padding: 16px; color: #0f172a; font-weight: 500; font-size: 13px;">${amtFormatted}</td>
                    <td style="padding: 16px;">
                        <span class="status-pill ${statusClass}">${item.status || 'Pending'}</span>
                    </td>
                    <td style="padding: 16px;">
                        <div style="display: flex; gap: 8px;">
                            <button class="btn-view" data-po="${item.poNumber}" data-supplier="${item.supplier || ''}" data-amount="${amtFormatted}" data-status="${item.status}" data-product="${item.productName || 'Order Items'}" data-qty="${item.quantity || item.itemsCount || 1}"><i data-lucide="eye" style="width:14px; height:14px;"></i> View</button>
                            <button class="btn-more"><i data-lucide="more-vertical" style="width:14px; height:14px;"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
        attachViewEvents();
    }

    // Modal & Panel Logic
    const poModal = document.getElementById('poModal');
    const viewPanel = document.getElementById('viewPanel');
    const panelOverlay = document.getElementById('panelOverlay');
    const panelBody = document.getElementById('panelBody');
    const poForm = document.getElementById('poForm');

    const closeAll = () => {
        if(poModal) poModal.classList.remove('active');
        if(viewPanel) viewPanel.classList.remove('active');
        if(panelOverlay) panelOverlay.classList.remove('active');
    };

    let currentRowToEdit = null;

    // Open New PO Modal
    document.getElementById('newPOBtn')?.addEventListener('click', () => {
        currentRowToEdit = null;
        if(poForm) poForm.reset();
        
        // Auto-generate unique PO Number
        let maxId = 0;
        const tbodyRef = document.getElementById('poTableBody');
        if (tbodyRef) {
            tbodyRef.querySelectorAll('tr[data-id]').forEach(row => {
                const poText = row.cells[0].textContent.trim();
                const match = poText.match(/\d+/);
                if (match) {
                    const id = parseInt(match[0], 10);
                    if (id > maxId) maxId = id;
                }
            });
        }
        const nextId = maxId + 1;
        const poInput = document.getElementById('poNumberInput');
        if (poInput) {
            poInput.value = `PO-${nextId.toString().padStart(3, '0')}`;
            poInput.readOnly = true;
            poInput.style.backgroundColor = '#f8fafc';
            poInput.style.cursor = 'not-allowed';
        }

        document.getElementById('modalTitle').textContent = 'New Purchase Order';
        document.getElementById('poSubmitBtn').textContent = 'Save Order';
        if(poModal) poModal.classList.add('active');
    });

    // Close buttons
    document.getElementById('closeModal')?.addEventListener('click', closeAll);
    document.getElementById('cancelModal')?.addEventListener('click', closeAll);
    document.getElementById('closePanel')?.addEventListener('click', closeAll);
    if(panelOverlay) panelOverlay.addEventListener('click', closeAll);

    // Form Submit (Append new row or Update existing)
    if(poForm) {
        poForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const num = document.getElementById('poNumberInput').value || 'PO-NEW';
            const sup = document.getElementById('poSupplierInput').value || 'New Supplier';
            const dat = document.getElementById('poDateInput').value || 'Today';
            const del = document.getElementById('poDeliveryInput').value || 'TBD';
            const itm = document.getElementById('poItemsInput').value || '1';
            const amt = document.getElementById('poAmountInput').value || '₹0';
            const prod = (document.getElementById('poProductInput')?.value || '').trim();
            const wh = document.getElementById('poWarehouseInput')?.value || 'Main Warehouse';
            const stat = document.getElementById('poStatusInput').value || 'Pending';

            try {
                const numericAmount = parseFloat(String(amt).replace(/[^0-9.]/g, '')) || 0;
                const parsedItems = parseInt(itm, 10) || 1;
                if (currentRowToEdit && currentRowToEdit.dataset.id) {
                    const res = await fetch(`/api/purchase-orders/${currentRowToEdit.dataset.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            poNumber: num,
                            supplier: sup,
                            orderDate: dat,
                            expectedDelivery: del,
                            itemsCount: parsedItems,
                            quantity: parsedItems,
                            totalAmount: numericAmount,
                            productName: prod || null,
                            warehouse: wh,
                            status: stat
                        })
                    });
                    if (!res.ok) {
                        const err = await res.json().catch(() => ({}));
                        alert(err.message || 'Error updating purchase order (Demo is read-only)');
                        return;
                    }
                } else {
                    const res = await fetch('/api/purchase-orders', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            poNumber: num,
                            supplier: sup,
                            orderDate: dat,
                            expectedDelivery: del,
                            itemsCount: parsedItems,
                            quantity: parsedItems,
                            totalAmount: numericAmount,
                            productName: prod || null,
                            warehouse: wh,
                            status: stat
                        })
                    });
                    if (!res.ok) {
                        const err = await res.json().catch(() => ({}));
                        alert(err.message || 'Error creating purchase order (Demo is read-only)');
                        return;
                    }
                }
                await loadBackendPOs();
                closeAll();
            } catch (err) {
                console.error('Error saving purchase order', err);
            }
        });
    }

    // View Button Logic
    const attachViewEvents = () => {
        document.querySelectorAll('.btn-view').forEach(btn => {
            btn.onclick = function() {
                const po = this.getAttribute('data-po');
                const supplier = this.getAttribute('data-supplier');
                const amount = this.getAttribute('data-amount');
                const status = this.getAttribute('data-status');
                
                let statusClass = 'status-pending';
                if (status === 'Received') statusClass = 'status-received';
                if (status === 'Cancelled') statusClass = 'status-cancelled';
                
                let initials = supplier.substring(0, 2).toUpperCase();

                if(panelBody) {
                    panelBody.innerHTML = `
                        <div style="text-align:center; margin-bottom: 24px;">
                            <div style="width:80px; height:80px; background:#eef2ff; color:#6366f1; font-size:32px; font-weight:700; margin:0 auto 16px; border-radius: 20px; display:flex; align-items:center; justify-content:center;">
                                ${initials}
                            </div>
                            <h2 style="font-size:22px; margin-bottom:4px; font-weight:600; color:#0F172A;">${po}</h2>
                            <p style="color:#64748B;">Purchase Order Details</p>
                        </div>
                        <div style="display:flex; flex-direction:column; gap:20px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                <span style="color:#64748B; font-size:14px;">Supplier</span>
                                <span style="font-weight:600; font-size:14px; color:#6366f1;">${supplier}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                <span style="color:#64748B; font-size:14px;">Total Amount</span>
                                <span style="font-weight:600; font-size:14px;">${amount}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                <span style="color:#64748B; font-size:14px;">Status</span>
                                <span class="status-pill ${statusClass}">${status}</span>
                            </div>
                        </div>
                        
                        <div style="margin-top: 24px;">
                            <h3 style="font-size: 16px; font-weight: 600; color: #0f172a; margin-bottom: 16px;">Order Items</h3>
                            <div style="overflow-x: auto;">
                                <table style="width: 100%; border-collapse: collapse; text-align: left;">
                                    <thead>
                                        <tr style="border-bottom: 1px solid #e2e8f0;">
                                            <th style="padding: 8px 4px; color: #64748b; font-size: 12px; font-weight: 500;">Product</th>
                                            <th style="padding: 8px 4px; color: #64748b; font-size: 12px; font-weight: 500; text-align: center;">Qty</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr style="border-bottom: 1px solid #f1f5f9;">
                                            <td style="padding: 12px 4px; font-size: 13px; color: #0f172a;">${this.getAttribute('data-product') || 'Order Items'}</td>
                                            <td style="padding: 12px 4px; font-size: 13px; color: #0f172a; text-align: center;">${this.getAttribute('data-qty') || 1}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    `;
                }
                if(viewPanel) viewPanel.classList.add('active');
                if(panelOverlay) panelOverlay.classList.add('active');
            };
        });
    };
    attachViewEvents();

    // Table Filtering Logic
    const mainSearch = document.getElementById('mainSearch');
    const tableSearch = document.getElementById('tableSearch');
    const statusFilter = document.getElementById('statusFilter');
    const supplierFilter = document.getElementById('supplierFilter');
    const fromDateInput = document.getElementById('fromDate');
    const toDateInput = document.getElementById('toDate');

    const filterTable = () => {
        let searchVal = mainSearch ? mainSearch.value.toLowerCase().trim() : '';
        if (!searchVal && tableSearch) searchVal = tableSearch.value.toLowerCase().trim();
        
        const statVal = statusFilter ? statusFilter.value : 'All Status';
        const supVal = supplierFilter ? supplierFilter.value : 'All Suppliers';
        
        const fDateStr = fromDateInput ? fromDateInput.value : '';
        const tDateStr = toDateInput ? toDateInput.value : '';

        let fromDate = null;
        let toDate = null;
        if (fDateStr) {
            // Parse YYYY-MM-DD to avoid timezone shifts
            const parts = fDateStr.split('-');
            fromDate = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0);
        }
        if (tDateStr) {
            const parts = tDateStr.split('-');
            toDate = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59);
        }

        const rows = document.getElementById('poTableBody')?.querySelectorAll('tr');
        if (!rows) return;

        const months = {Jan:0, Feb:1, Mar:2, Apr:3, May:4, Jun:5, Jul:6, Aug:7, Sep:8, Oct:9, Nov:10, Dec:11};

        rows.forEach(row => {
            if (!row.cells || row.cells.length < 7) return;
            const po = row.cells[0].textContent.toLowerCase();
            const supplier = row.cells[1].textContent.trim();
            const orderDateStr = row.cells[2].textContent.trim(); // e.g. "18 Jun 2025"
            const status = row.cells[6].textContent.trim();

            const matchesSearch = po.includes(searchVal) || supplier.toLowerCase().includes(searchVal);
            const matchesStat = statVal === 'All Status' || status === statVal;
            const matchesSup = supVal === 'All Suppliers' || supplier === supVal;
            
            let matchesDate = true;
            if (fromDate || toDate) {
                let orderDate = null;
                const dParts = orderDateStr.split(' ');
                if (dParts.length === 3 && months[dParts[1]] !== undefined) {
                    orderDate = new Date(parseInt(dParts[2]), months[dParts[1]], parseInt(dParts[0]), 12, 0, 0);
                } else {
                    orderDate = new Date(orderDateStr);
                    orderDate.setHours(12, 0, 0, 0); // safe middle of day
                }

                if (fromDate && orderDate < fromDate) matchesDate = false;
                if (toDate && orderDate > toDate) matchesDate = false;
            }

            if (matchesSearch && matchesStat && matchesSup && matchesDate) {
                row.style.display = '';
            } else {
                row.style.display = 'none';
            }
        });
    };

    mainSearch?.addEventListener('input', filterTable);
    tableSearch?.addEventListener('input', filterTable);
    statusFilter?.addEventListener('change', filterTable);
    supplierFilter?.addEventListener('change', filterTable);
    fromDateInput?.addEventListener('change', filterTable);
    toDateInput?.addEventListener('change', filterTable);

    document.getElementById('clearFilters')?.addEventListener('click', () => {
        if(mainSearch) mainSearch.value = '';
        if(tableSearch) tableSearch.value = '';
        if(statusFilter) statusFilter.selectedIndex = 0;
        if(supplierFilter) supplierFilter.selectedIndex = 0;
        if(fromDateInput) fromDateInput.value = '';
        if(toDateInput) toDateInput.value = '';
        filterTable();
    });

    // Header filter button scroll animation
    document.getElementById('headerFilterBtn')?.addEventListener('click', () => {
        const filtersSection = document.querySelector('.po-filters');
        if (filtersSection) {
            filtersSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
            filtersSection.style.transition = 'all 0.3s ease';
            filtersSection.style.transform = 'scale(1.02)';
            filtersSection.style.boxShadow = '0 0 15px rgba(99, 102, 241, 0.4)';
            setTimeout(() => {
                filtersSection.style.transform = 'scale(1)';
                filtersSection.style.boxShadow = 'none';
            }, 600);
        }
    });

    // Toolbar actions
    document.getElementById('downloadBtn')?.addEventListener('click', () => {
        const headers = ['PO Number', 'Supplier', 'Order Date', 'Expected Delivery', 'Items', 'Total Amount', 'Status'];
        const exportRows = [];
        const rows = document.getElementById('poTableBody')?.querySelectorAll('tr');
        if (rows) {
            rows.forEach(row => {
                if (row.style.display !== 'none' && row.cells && row.cells.length >= 7) {
                    exportRows.push([
                        row.cells[0].textContent.trim(),
                        row.cells[1].textContent.trim(),
                        row.cells[2].textContent.trim(),
                        row.cells[3].textContent.trim(),
                        row.cells[4].textContent.trim(),
                        row.cells[5].textContent.trim().replace(/,/g, ''),
                        row.cells[6].textContent.trim()
                    ]);
                }
            });
        }
        if (window.QuantixCSV) {
            window.QuantixCSV.exportRows('purchase_orders.csv', headers, exportRows, { emptyMessage: 'No purchase orders available to export.' });
        }
    });

    // Theme toggling is handled centrally by sidebar-loader.js

    // Profile dropdown items
    document.querySelectorAll('.profile-dropdown .dropdown-item').forEach(item => {
        if (item.classList.contains('text-danger') || item.textContent.includes('Logout')) {
            item.addEventListener('click', () => {
                window.location.href = 'login.html';
            });
        } else if (item.textContent.includes('Settings')) {
            item.addEventListener('click', () => {
                window.location.href = 'settings.html';
            });
        } else if (item.textContent.includes('Profile')) {
            item.addEventListener('click', () => {
                window.location.href = 'settings.html';
            });
        }
    });

    // Global Click Handler
    document.addEventListener('click', (e) => {
        // Close dropdown menus if clicking outside
        if (!e.target.closest('.dropdown-menu')) {
            document.querySelectorAll('.dropdown-menu').forEach(menu => {
                menu.classList.remove('active');
            });
        }

        const btnMore = e.target.closest('.btn-more');
        
        // Remove existing action menus
        document.querySelectorAll('.action-menu').forEach(m => m.remove());
        
        if (btnMore) {
            e.stopPropagation();
            const rect = btnMore.getBoundingClientRect();
            const menu = document.createElement('div');
            menu.className = 'action-menu';
            menu.style.position = 'fixed';
            menu.style.top = `${rect.bottom + 5}px`;
            menu.style.left = `${rect.right - 140}px`;
            menu.style.background = '#fff';
            menu.style.border = '1px solid #e2e8f0';
            menu.style.borderRadius = '8px';
            menu.style.boxShadow = '0 4px 15px rgba(0,0,0,0.1)';
            menu.style.padding = '4px 0';
            menu.style.zIndex = '9999';
            menu.style.minWidth = '140px';
            
            menu.innerHTML = `
                <div class="action-item edit-btn" style="padding: 8px 16px; cursor: pointer; display: flex; align-items: center; gap: 8px; font-size: 13px; color: #475569;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='none'">
                    <i data-lucide="edit" style="width:14px; height:14px;"></i> Edit Order
                </div>
                <div class="action-item delete-btn" style="padding: 8px 16px; cursor: pointer; display: flex; align-items: center; gap: 8px; font-size: 13px; color: #ef4444;" onmouseover="this.style.background='#fef2f2'" onmouseout="this.style.background='none'">
                    <i data-lucide="trash-2" style="width:14px; height:14px;"></i> Delete
                </div>
            `;
            document.body.appendChild(menu);
            if (typeof lucide !== 'undefined') lucide.createIcons();

            menu.querySelector('.edit-btn').addEventListener('click', (ev) => {
                ev.stopPropagation();
                currentRowToEdit = btnMore.closest('tr');
                if (currentRowToEdit) {
                    const cells = currentRowToEdit.cells;
                    const poInput = document.getElementById('poNumberInput');
                    poInput.value = cells[0].textContent.trim();
                    poInput.readOnly = true;
                    poInput.style.backgroundColor = '#f8fafc';
                    poInput.style.cursor = 'not-allowed';
                    
                    document.getElementById('poSupplierInput').value = cells[1].textContent.trim();
                    document.getElementById('poDateInput').value = cells[2].textContent.trim();
                    document.getElementById('poDeliveryInput').value = cells[3].textContent.trim();
                    document.getElementById('poItemsInput').value = cells[4].textContent.trim();
                    document.getElementById('poAmountInput').value = cells[5].textContent.trim();
                    const poProdEl = document.getElementById('poProductInput');
                    if (poProdEl) poProdEl.value = currentRowToEdit.dataset.product || '';
                    const poWhEl = document.getElementById('poWarehouseInput');
                    if (poWhEl && currentRowToEdit.dataset.warehouse) poWhEl.value = currentRowToEdit.dataset.warehouse;
                    document.getElementById('poStatusInput').value = cells[6].textContent.trim();
                }
                
                const poModal = document.getElementById('poModal');
                document.getElementById('modalTitle').textContent = 'Edit Purchase Order';
                document.getElementById('poSubmitBtn').textContent = 'Save Changes';
                if (poModal) poModal.classList.add('active');
                menu.remove();
            });

            menu.querySelector('.delete-btn').addEventListener('click', async (ev) => {
                ev.stopPropagation();
                const tr = btnMore.closest('tr');
                if (confirm("Are you sure you want to delete this purchase order?")) {
                    if (tr && tr.dataset.id) {
                        try {
                            const res = await fetch(`/api/purchase-orders/${tr.dataset.id}`, { method: 'DELETE' });
                            if (!res.ok) {
                                const err = await res.json().catch(() => ({}));
                                alert(err.message || 'Error deleting purchase order (Demo is read-only)');
                                return;
                            }
                            await loadBackendPOs();
                        } catch (e) {
                            console.error('Error deleting purchase order', e);
                        }
                    } else if (tr) {
                        tr.remove();
                    }
                }
                menu.remove();
            });
        }
    });

    loadBackendPOs();
});
