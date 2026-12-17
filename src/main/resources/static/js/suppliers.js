document.addEventListener('DOMContentLoaded', () => {
    // Initialize icons
    lucide.createIcons();

    // Theme toggling is handled centrally by sidebar-loader.js

    // Modals
    const supplierModal = document.getElementById('supplierModal');
    const deleteModal = document.getElementById('deleteModal');
    const viewPanel = document.getElementById('viewPanel');
    const panelOverlay = document.getElementById('panelOverlay');
    const modalTitle = document.getElementById('modalTitle');
    const supplierForm = document.getElementById('supplierForm');

    let currentRowToEdit = null;
    let currentRowToDelete = null;

    // Open Add Modal
    document.getElementById('addSupplierBtn')?.addEventListener('click', () => {
        modalTitle.textContent = 'Add Supplier';
        supplierForm.reset();
        currentRowToEdit = null;
        supplierModal.classList.add('active');
    });

    const closeAll = () => {
        supplierModal?.classList.remove('active');
        deleteModal?.classList.remove('active');
        viewPanel?.classList.remove('active');
        panelOverlay?.classList.remove('active');
    };

    document.getElementById('closeModal')?.addEventListener('click', closeAll);
    document.getElementById('cancelModal')?.addEventListener('click', closeAll);
    document.getElementById('cancelDelete')?.addEventListener('click', closeAll);
    document.getElementById('closePanel')?.addEventListener('click', closeAll);
    panelOverlay?.addEventListener('click', closeAll);

    // Save Logic
    supplierForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('sName').value;
        const contact = document.getElementById('sContact').value;
        const email = document.getElementById('sEmail').value;
        const phone = document.getElementById('sPhone').value;
        const category = document.getElementById('sCategory').value;
        const status = document.getElementById('sStatus').value;
        
        let initials = name.substring(0, 2).toUpperCase();
        let initClass = 'gl';

        try {
            if (currentRowToEdit && currentRowToEdit.dataset.id) {
                const res = await fetch(`/api/suppliers/${currentRowToEdit.dataset.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, contactPerson: contact, email, phone, category, status })
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    alert(err.message || 'Error updating supplier (Demo is read-only)');
                    return;
                }
            } else {
                const res = await fetch('/api/suppliers', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, contactPerson: contact, email, phone, category, status, totalOrders: 0, totalSpent: 0.0 })
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    alert(err.message || 'Error creating supplier (Demo is read-only)');
                    return;
                }
            }
            await loadBackendSuppliers();
            closeAll();
        } catch (e) {
            console.error('Error saving supplier', e);
        }
    });

    document.getElementById('confirmDelete')?.addEventListener('click', async () => {
        if (currentRowToDelete && currentRowToDelete.dataset.id) {
            try {
                const res = await fetch(`/api/suppliers/${currentRowToDelete.dataset.id}`, { method: 'DELETE' });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    alert(err.message || 'Error deleting supplier (Demo is read-only)');
                    return;
                }
                await loadBackendSuppliers();
            } catch (e) {
                console.error('Error deleting supplier', e);
            }
        }
        closeAll();
    });

    const attachRowEvents = () => {
        document.querySelectorAll('.action-icon.delete').forEach(btn => {
            btn.onclick = function() {
                currentRowToDelete = this.closest('tr');
                deleteModal.classList.add('active');
            };
        });

        document.querySelectorAll('.action-icon.edit').forEach(btn => {
            btn.onclick = function() {
                currentRowToEdit = this.closest('tr');
                modalTitle.textContent = 'Edit Supplier';
                
                const cells = currentRowToEdit.querySelectorAll('td');
                const nameCell = cells[0].querySelector('span').textContent;
                
                document.getElementById('sName').value = nameCell;
                document.getElementById('sContact').value = cells[1].textContent;
                document.getElementById('sEmail').value = cells[2].textContent;
                document.getElementById('sPhone').value = cells[3].textContent;
                document.getElementById('sCategory').value = cells[4].textContent;
                document.getElementById('sStatus').value = cells[7].textContent.includes('Active') ? 'Active' : 'Inactive';
                
                supplierModal.classList.add('active');
            };
        });

        document.querySelectorAll('.action-icon.view, .supplier-name-link').forEach(btn => {
            btn.onclick = function() {
                const tr = this.closest('tr');
                const cells = tr.querySelectorAll('td');
                
                const name = cells[0].querySelector('span').textContent;
                const initials = cells[0].querySelector('.supplier-logo').textContent;
                const bgClass = cells[0].querySelector('.supplier-logo').className.split(' ').find(c => c !== 'supplier-logo');
                
                const contact = cells[1].textContent;
                const email = cells[2].textContent;
                const phone = cells[3].textContent;
                const cat = cells[4].innerHTML;
                const orders = cells[5].textContent;
                const spent = cells[6].textContent;
                const status = cells[7].innerHTML;
                const last = cells[8].textContent;

                document.getElementById('panelBody').innerHTML = `
                    <div style="text-align:center; margin-bottom: 24px;">
                        <div class="supplier-logo ${bgClass}" style="width:80px; height:80px; font-size:32px; margin:0 auto 16px; border-radius: 20px;">
                            ${initials}
                        </div>
                        <h2 style="font-size:22px; margin-bottom:4px; font-weight:600; color:#0F172A;">${name}</h2>
                        <p style="color:#64748B;">${contact}</p>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:20px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Email</span>
                            <span style="font-weight:500; font-size:14px; color:#6366f1;">${email}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Phone</span>
                            <span style="font-weight:500; font-size:14px;">${phone}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Category</span>
                            ${cat}
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Total Orders</span>
                            <span style="font-weight:600; font-size:14px;">${orders}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Total Spent</span>
                            <span style="font-weight:600; font-size:14px;">${spent}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Status</span>
                            ${status}
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Last Order</span>
                            <span style="font-weight:500; font-size:14px;">${last}</span>
                        </div>
                    </div>
                    
                    <div style="margin-top: 24px;">
                        <h3 style="font-size: 16px; font-weight: 600; color: #0f172a; margin-bottom: 16px;">Recent Products Supplied</h3>
                        <div style="overflow-x: auto;">
                            <table style="width: 100%; border-collapse: collapse; text-align: left;">
                                <thead>
                                    <tr style="border-bottom: 1px solid #e2e8f0;">
                                        <th style="padding: 8px 4px; color: #64748b; font-size: 12px; font-weight: 500;">Product</th>
                                        <th style="padding: 8px 4px; color: #64748b; font-size: 12px; font-weight: 500; text-align: center;">Qty</th>
                                        <th style="padding: 8px 4px; color: #64748b; font-size: 12px; font-weight: 500;">Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr style="border-bottom: 1px solid #f1f5f9;">
                                        <td style="padding: 8px 4px; font-size: 13px; color: #0f172a;">Professional Laptop M1</td>
                                        <td style="padding: 8px 4px; font-size: 13px; color: #0f172a; text-align: center;">500</td>
                                        <td style="padding: 8px 4px; font-size: 13px; color: #64748b;">15 Jun 2025</td>
                                    </tr>
                                    <tr style="border-bottom: 1px solid #f1f5f9;">
                                        <td style="padding: 8px 4px; font-size: 13px; color: #0f172a;">Wireless Optical Mouse</td>
                                        <td style="padding: 8px 4px; font-size: 13px; color: #0f172a; text-align: center;">250</td>
                                        <td style="padding: 8px 4px; font-size: 13px; color: #64748b;">12 Jun 2025</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 8px 4px; font-size: 13px; color: #0f172a;">Mechanical Keyboard</td>
                                        <td style="padding: 8px 4px; font-size: 13px; color: #0f172a; text-align: center;">1,200</td>
                                        <td style="padding: 8px 4px; font-size: 13px; color: #64748b;">05 Jun 2025</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                `;
                
                viewPanel.classList.add('active');
                panelOverlay.classList.add('active');
            };
        });
    };

    let liveSuppliers = [];
    const loadBackendSuppliers = async () => {
        const tableBody = document.getElementById('suppliersTableBody');
        if(!tableBody) return;

        try {
            const res = await fetch('/api/suppliers');
            if (res.ok) {
                liveSuppliers = await res.json();
            }
        } catch (e) {
            console.error('Failed to load suppliers', e);
        }

        // Update stats
        const total = liveSuppliers.length;
        const active = liveSuppliers.filter(s => s.status === 'Active').length;
        const totalOrders = liveSuppliers.reduce((sum, s) => sum + (parseInt(s.totalOrders) || 0), 0);
        let totalSpentSum = 0;
        liveSuppliers.forEach(s => {
            const num = typeof s.totalSpent === 'number' ? s.totalSpent : (parseFloat(String(s.totalSpent || '0').replace(/[^0-9.]/g, '')) || 0);
            totalSpentSum += num;
        });

        const elTotal = document.getElementById('statTotalSuppliers');
        if (elTotal) elTotal.textContent = total;
        const elActive = document.getElementById('statActiveSuppliers');
        if (elActive) elActive.textContent = active;
        const elOrders = document.getElementById('statTotalOrders');
        if (elOrders) elOrders.textContent = totalOrders;
        const elSpent = document.getElementById('statTotalSpent');
        if (elSpent) elSpent.textContent = '$' + totalSpentSum.toLocaleString();
        const elPending = document.getElementById('statPendingOrders');
        if (elPending) elPending.textContent = '0';

        // Top spend list
        const topSpendList = document.getElementById('topSpendList');
        if (topSpendList) {
            if (liveSuppliers.length === 0) {
                topSpendList.innerHTML = '<div style="padding: 20px; text-align: center; color: #64748B; font-size: 13px;">No supplier spend history yet.</div>';
            } else {
                let html = '';
                const getSpent = (s) => typeof s.totalSpent === 'number' ? s.totalSpent : (parseFloat(String(s.totalSpent || '0').replace(/[^0-9.]/g, '')) || 0);
                const sorted = [...liveSuppliers].sort((a,b) => getSpent(b) - getSpent(a)).slice(0, 5);
                const maxVal = getSpent(sorted[0]) || 1;
                sorted.forEach(t => {
                    const valNum = getSpent(t);
                    const pct = Math.round((valNum / maxVal) * 100);
                    html += `
                        <div class="list-chart-item" style="margin-bottom: 2px;">
                            <div class="label" style="width: 140px; font-weight: 500;">${t.name}</div>
                            <div class="list-chart-bar-container"><div class="list-chart-bar bar-purple" style="width: ${pct}%"></div></div>
                            <div class="list-chart-value" style="width: 75px;">$${valNum.toLocaleString()}</div>
                        </div>
                    `;
                });
                topSpendList.innerHTML = html;
            }
        }

        if (liveSuppliers.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="10" style="text-align: center; padding: 48px 20px; color: #64748B; font-size: 13.5px;">
                        <i class="fa-solid fa-truck" style="font-size: 32px; color: #CBD5E1; margin-bottom: 10px; display: block;"></i>
                        No suppliers found in your directory.<br>
                        Click <strong>Add Supplier</strong> to register your first vendor.
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        liveSuppliers.forEach(d => {
            const statusHtml = d.status === 'Active' ? `<span class="status-pill status-active">Active</span>` : `<span class="status-pill status-inactive">Inactive</span>`;
            const initClass = d.logoClass || 'gl';
            const initials = d.initials || (d.name ? d.name.substring(0,2).toUpperCase() : 'SU');
            let catClass = 'electronics';
            if(d.category === 'Office Supplies') catClass = 'office';
            if(d.category === 'Furniture') catClass = 'furniture';
            if(d.category === 'IT Equipment') catClass = 'it-equipment';
            if(d.category === 'Raw Materials') catClass = 'raw-materials';
            if(d.category === 'Packaging') catClass = 'packaging';

            html += `
                <tr data-id="${d.id}">
                    <td>
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <div class="supplier-logo ${initClass}">${initials}</div>
                            <span class="supplier-name-link" style="font-weight: 600; color: #6366f1; cursor: pointer; text-decoration: none;" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">${d.name}</span>
                        </div>
                    </td>
                    <td style="color:#475569;">${d.contactPerson || '-'}</td>
                    <td style="color:#6366f1; font-weight:500;">${d.email || '-'}</td>
                    <td style="color:#475569;">${d.phone || '-'}</td>
                    <td><span class="cat-tag ${catClass}">${d.category || 'General'}</span></td>
                    <td style="font-weight:600; text-align:center;">${d.totalOrders != null ? d.totalOrders : 0}</td>
                    <td style="font-weight:600;">$${Number(d.totalSpent || 0).toLocaleString()}</td>
                    <td>${statusHtml}</td>
                    <td style="color:#64748b;">-</td>
                    <td>
                        <div class="action-buttons">
                            <button class="action-icon view" title="View"><i class="fa-regular fa-eye"></i></button>
                            <button class="action-icon edit" title="Edit"><i class="fa-solid fa-pen"></i></button>
                            <button class="action-icon delete" title="Delete"><i class="fa-regular fa-trash-can"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;
        attachRowEvents();
    };

    loadBackendSuppliers();

    // Pagination Dummy Setup
    const pageControls = document.querySelector('.pagination-controls');
    if (pageControls) {
        let controlsHTML = `
            <button class="page-btn" style="width: 28px; height: 28px; border: 1px solid #E2E8F0; background: white; border-radius: 6px; cursor: pointer; color: #475569; display: flex; align-items: center; justify-content: center;"><i data-lucide="chevron-left" style="width: 14px; height: 14px;"></i></button>
            <button class="page-btn active" style="width: 28px; height: 28px; border: none; background: #6366f1; color: white; border-radius: 6px; cursor: pointer; font-weight: 500; font-size: 12px;">1</button>
            <button class="page-btn" style="width: 28px; height: 28px; border: 1px solid #E2E8F0; background: white; border-radius: 6px; cursor: pointer; color: #475569; font-size: 12px;">2</button>
            <button class="page-btn" style="width: 28px; height: 28px; border: 1px solid #E2E8F0; background: white; border-radius: 6px; cursor: pointer; color: #475569; font-size: 12px;">3</button>
            <button class="page-btn" style="width: 28px; height: 28px; border: 1px solid #E2E8F0; background: white; border-radius: 6px; cursor: pointer; color: #475569; font-size: 12px;">4</button>
            <button class="page-btn" style="width: 28px; height: 28px; border: 1px solid #E2E8F0; background: white; border-radius: 6px; cursor: pointer; color: #475569; font-size: 12px;">5</button>
            <button class="page-btn" style="width: 28px; height: 28px; border: 1px solid #E2E8F0; background: white; border-radius: 6px; cursor: pointer; color: #475569; font-size: 12px;">6</button>
            <button class="page-btn" style="width: 28px; height: 28px; border: 1px solid #E2E8F0; background: white; border-radius: 6px; cursor: pointer; color: #475569; display: flex; align-items: center; justify-content: center;"><i data-lucide="chevron-right" style="width: 14px; height: 14px;"></i></button>
        `;
        pageControls.innerHTML = controlsHTML;
        lucide.createIcons();
    }

    // Table Filtering Logic
    const mainSearch = document.getElementById('mainSearch');
    const tableSearch = document.getElementById('tableSearch');
    const statusFilter = document.getElementById('statusFilter');
    const catFilter = document.getElementById('catFilter');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');

    const filterTable = () => {
        const searchVal = (mainSearch?.value || tableSearch?.value || '').toLowerCase().trim();
        const statVal = statusFilter.value;
        const catVal = catFilter.value;

        const rows = document.getElementById('suppliersTableBody').querySelectorAll('tr');
        
        rows.forEach(row => {
            if (!row.cells || row.cells.length < 8) return;
            const name = row.cells[0].textContent.toLowerCase();
            const contact = row.cells[1].textContent.toLowerCase();
            const email = row.cells[2].textContent.toLowerCase();
            const cat = row.cells[4].textContent;
            const stat = row.cells[7].textContent;

            const matchesSearch = name.includes(searchVal) || contact.includes(searchVal) || email.includes(searchVal);
            const matchesStat = statVal === '' || stat === statVal;
            const matchesCat = catVal === '' || cat === catVal;

            if (matchesSearch && matchesStat && matchesCat) {
                row.style.display = '';
            } else {
                row.style.display = 'none';
            }
        });
    };

    mainSearch?.addEventListener('input', () => {
        if (tableSearch) tableSearch.value = mainSearch.value;
        filterTable();
    });
    tableSearch?.addEventListener('input', () => {
        if (mainSearch) mainSearch.value = tableSearch.value;
        filterTable();
    });
    statusFilter?.addEventListener('change', filterTable);
    catFilter?.addEventListener('change', filterTable);

    resetFiltersBtn?.addEventListener('click', () => {
        if (mainSearch) mainSearch.value = '';
        if (tableSearch) tableSearch.value = '';
        if (statusFilter) statusFilter.value = '';
        if (catFilter) catFilter.value = '';
        filterTable();
    });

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

    // Header filter button scroll animation (matches warehouse page exactly)
    document.getElementById('headerFilterBtn')?.addEventListener('click', () => {
        const filtersSection = document.querySelector('.table-filters');
        if (filtersSection) {
            filtersSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
            filtersSection.style.transition = 'all 0.3s ease';
            filtersSection.style.transform = 'scale(1.02)';
            filtersSection.style.boxShadow = '0 0 15px rgba(91, 95, 248, 0.4)';
            setTimeout(() => {
                filtersSection.style.transform = 'scale(1)';
                filtersSection.style.boxShadow = 'none';
            }, 600);
            const searchInput = filtersSection.querySelector('input');
            if (searchInput) searchInput.focus();
        }
    });

    // CSV Download
    document.getElementById('downloadBtn')?.addEventListener('click', () => {
        const headers = ['Supplier', 'Contact Person', 'Email', 'Phone', 'Category', 'Total Orders', 'Total Spent', 'Status', 'Last Order'];
        const rows = document.getElementById('suppliersTableBody')?.querySelectorAll('tr') || [];
        const exportRows = [];
        rows.forEach(row => {
            if (row.style.display !== 'none' && row.cells && row.cells.length >= 9) {
                exportRows.push([
                    row.cells[0].textContent.trim(),
                    row.cells[1].textContent.trim(),
                    row.cells[2].textContent.trim(),
                    row.cells[3].textContent.trim(),
                    row.cells[4].textContent.trim(),
                    row.cells[5].textContent.trim(),
                    row.cells[6].textContent.trim().replace(/,/g, ''),
                    row.cells[7].textContent.trim(),
                    row.cells[8].textContent.trim()
                ]);
            }
        });
        if (window.QuantixCSV) {
            window.QuantixCSV.exportRows('suppliers.csv', headers, exportRows, { emptyMessage: 'No suppliers available to export.' });
        }
    });
});
