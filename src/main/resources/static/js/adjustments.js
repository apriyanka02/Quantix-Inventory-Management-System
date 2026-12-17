document.addEventListener('DOMContentLoaded', () => {
    // Link header filter to table search
    const headerFilterBtn = document.getElementById('headerFilterBtn');
    if (headerFilterBtn) {
        headerFilterBtn.addEventListener('click', () => {
            const filtersSection = document.querySelector('.po-filters');
            if (filtersSection) {
                filtersSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
                filtersSection.style.transition = 'all 0.3s ease';
                filtersSection.style.transform = 'scale(1.02)';
                filtersSection.style.boxShadow = '0 0 15px rgba(91, 95, 248, 0.4)';
                setTimeout(() => {
                    filtersSection.style.transform = 'scale(1)';
                    filtersSection.style.boxShadow = 'none';
                }, 600);
            }
        });
    }

    let currentPage = 1;
    const itemsPerPage = 10;
    let filteredRows = [];

    const updatePaginationUI = () => {
        const totalItems = filteredRows.length;
        const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;

        if (currentPage > totalPages) currentPage = totalPages;

        const startIdx = (currentPage - 1) * itemsPerPage;
        const endIdx = Math.min(startIdx + itemsPerPage, totalItems);

        document.querySelectorAll('#transfersTable tbody tr').forEach(row => row.style.display = 'none');

        for (let i = startIdx; i < endIdx; i++) {
            if (filteredRows[i]) filteredRows[i].style.display = '';
        }

        const paginationInfo = document.querySelector('#paginationControls')?.previousElementSibling;
        if (paginationInfo) {
            paginationInfo.innerHTML = `Showing <span style="font-weight:600; color:#0f172a;">${totalItems > 0 ? startIdx + 1 : 0}</span> to <span style="font-weight:600; color:#0f172a;">${endIdx}</span> of <span style="font-weight:600; color:#0f172a;">${totalItems}</span> entries`;
        }

        const pageControls = document.getElementById('paginationControls');
        if (pageControls) {
            let controlsHTML = `<button id="prevPage" style="width:32px; height:32px; border-radius:6px; border:1px solid #e2e8f0; background:white; color:#64748b; display:flex; align-items:center; justify-content:center; cursor:${currentPage === 1 ? 'not-allowed' : 'pointer'}; opacity:${currentPage === 1 ? '0.5' : '1'};" ${currentPage === 1 ? 'disabled' : ''}><i data-lucide="chevron-left" style="height:16px;"></i></button>`;

            let startPage = Math.max(1, currentPage - 1);
            let endPage = Math.min(totalPages, currentPage + 1);

            if (currentPage === 1) endPage = Math.min(totalPages, 3);
            if (currentPage === totalPages) startPage = Math.max(1, totalPages - 2);

            for (let p = startPage; p <= endPage; p++) {
                if (p === currentPage) {
                    controlsHTML += `<button class="page-btn" data-page="${p}" style="width:32px; height:32px; border-radius:6px; border:none; background:#6366f1; color:white; font-weight:600; display:flex; align-items:center; justify-content:center; cursor:pointer;">${p}</button>`;
                } else {
                    controlsHTML += `<button class="page-btn" data-page="${p}" style="width:32px; height:32px; border-radius:6px; border:1px solid #e2e8f0; background:white; color:#64748b; font-weight:500; display:flex; align-items:center; justify-content:center; cursor:pointer;">${p}</button>`;
                }
            }

            controlsHTML += `<button id="nextPage" style="width:32px; height:32px; border-radius:6px; border:1px solid #e2e8f0; background:white; color:#64748b; display:flex; align-items:center; justify-content:center; cursor:${currentPage === totalPages ? 'not-allowed' : 'pointer'}; opacity:${currentPage === totalPages ? '0.5' : '1'};" ${currentPage === totalPages ? 'disabled' : ''}><i data-lucide="chevron-right" style="height:16px;"></i></button>`;

            pageControls.innerHTML = controlsHTML;

            if (typeof lucide !== 'undefined') {
                lucide.createIcons({ root: pageControls });
            }

            pageControls.querySelectorAll('.page-btn').forEach(btn => {
                btn.onclick = () => {
                    currentPage = parseInt(btn.getAttribute('data-page'));
                    updatePaginationUI();
                };
            });
            const prevBtn = document.getElementById('prevPage');
            if (prevBtn) prevBtn.onclick = () => { if (currentPage > 1) { currentPage--; updatePaginationUI(); } };
            const nextBtn = document.getElementById('nextPage');
            if (nextBtn) nextBtn.onclick = () => { if (currentPage < totalPages) { currentPage++; updatePaginationUI(); } };
        }
    };

    // Unified Filter Logic
    const filterTable = () => {
        const searchVal1 = document.querySelector('.po-filters input[type="text"]')?.value.toLowerCase() || '';
        const searchVal2 = document.getElementById('mainSearch')?.value.toLowerCase() || '';
        const searchVal = searchVal1 || searchVal2;

        const selects = document.querySelectorAll('.po-filters select');
        const typeFilter = selects[0]?.value === 'All Types' ? '' : selects[0]?.value.toLowerCase();
        const reasonFilter = selects[1]?.value === 'All Reasons' ? '' : selects[1]?.value.toLowerCase();
        const warehouseFilter = selects[2]?.value === 'All Warehouses' ? '' : selects[2]?.value.toLowerCase();

        const dateInputs = document.querySelectorAll('.po-filters input[type="date"]');
        const fromDateVal = dateInputs[0]?.value ? new Date(dateInputs[0].value) : null;
        const toDateVal = dateInputs[1]?.value ? new Date(dateInputs[1].value) : null;
        if (toDateVal) toDateVal.setHours(23, 59, 59, 999);
        if (fromDateVal) fromDateVal.setHours(0, 0, 0, 0);

        filteredRows = [];
        document.querySelectorAll('#transfersTable tbody tr[data-id]').forEach(row => {
            if (!row.cells || row.cells.length < 7) return;
            const textContent = row.textContent.toLowerCase();
            const dateStr = row.cells[1]?.textContent.trim();
            const rowDate = dateStr ? new Date(dateStr) : null;
            const type = row.cells[4]?.textContent.toLowerCase() || '';
            const reason = row.cells[6]?.textContent.toLowerCase() || '';
            const warehouse = row.cells[3]?.textContent.toLowerCase() || '';

            const matchesSearch = searchVal === '' || textContent.includes(searchVal);
            const matchesType = typeFilter === '' || type.includes(typeFilter);
            const matchesReason = reasonFilter === '' || reason.includes(reasonFilter);
            const matchesWarehouse = warehouseFilter === '' || warehouse.includes(warehouseFilter);

            let matchesDate = true;
            if (rowDate && !isNaN(rowDate)) {
                if (fromDateVal && rowDate < fromDateVal) matchesDate = false;
                if (toDateVal && rowDate > toDateVal) matchesDate = false;
            }

            if (matchesSearch && matchesType && matchesReason && matchesWarehouse && matchesDate) {
                filteredRows.push(row);
            }
        });

        currentPage = 1;
        updatePaginationUI();
    };

    document.querySelectorAll('.po-filters input, .po-filters select').forEach(el => el.addEventListener('input', filterTable));
    const mainSearch = document.getElementById('mainSearch');
    if (mainSearch) mainSearch.addEventListener('input', filterTable);

    const btnClear = document.querySelector('.btn-clear');
    if (btnClear) {
        btnClear.addEventListener('click', () => {
            document.querySelectorAll('.po-filters input').forEach(input => input.value = '');
            if (mainSearch) mainSearch.value = '';
            document.querySelectorAll('.po-filters select').forEach(select => select.selectedIndex = 0);
            filterTable();
        });
    }

    // Initial Pagination Setup
    async function loadBackendAdjustments() {
        const tableBody = document.querySelector('#transfersTable tbody');
        if (!tableBody) return;
        let list = [];
        try {
            const [res, whRes, prodRes] = await Promise.all([
                fetch('/api/adjustments'),
                fetch('/api/warehouses'),
                fetch('/api/products').catch(() => null)
            ]);
            if (res.ok) list = await res.json();
            if (whRes.ok) {
                const whs = await whRes.json();
                if (whs && whs.length > 0) {
                    const whSel = document.getElementById('warehouseInput');
                    if (whSel) whSel.innerHTML = whs.map(w => `<option value="${w.name}">${w.name}</option>`).join('');
                }
            }
            if (prodRes && prodRes.ok) {
                const prods = await prodRes.json();
                const dl = document.getElementById('adjustmentProductOptions');
                if (dl && Array.isArray(prods)) {
                    dl.innerHTML = prods.map(p => `<option value="${p.name}">`).join('');
                }
            }
        } catch (e) {
            console.error('Failed to load adjustments', e);
        }

        const cards = document.querySelectorAll('.summary-cards .card-value');
        if (cards && cards.length >= 4) {
            cards[0].textContent = list.length;
            cards[1].textContent = list.filter(a => (a.quantity || 0) >= 0).length;
            cards[2].textContent = list.filter(a => (a.quantity || 0) < 0).length;
            const totalAbs = list.reduce((sum, a) => sum + Math.abs(parseInt(a.quantity) || 0), 0);
            cards[3].textContent = totalAbs.toLocaleString();
        }

        if (list.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="10" style="text-align: center; padding: 48px 20px; color: #64748B; font-size: 13.5px;">
                        No inventory adjustments recorded yet.<br>
                        Click <strong>Add Adjustment</strong> to record stock discrepancies or damaged items.
                    </td>
                </tr>
            `;
            filteredRows = [];
            updatePaginationUI();
            return;
        }

        let html = '';
        list.forEach(a => {
            const qtyVal = parseInt(a.quantity) || 0;
            const isPos = qtyVal >= 0;
            const typeText = isPos ? 'Positive' : 'Negative';
            const statusClass = isPos ? 'status-completed' : 'status-cancelled';
            const qtyColor = isPos ? '#16a34a' : '#ef4444';
            const qtyFormatted = isPos ? `+${qtyVal}` : `${qtyVal}`;

            html += `
                <tr data-id="${a.id}">
                    <td class="adj-id">${a.adjustmentNumber || '-'}</td>
                    <td class="text-dark">${a.adjustmentDate || '-'}</td>
                    <td><div class="product-info"><div class="fw-500 text-dark">${a.productName || '-'}</div><div class="text-gray" style="font-size:12px">${a.sku || '-'}</div></div></td>
                    <td class="text-dark">${a.warehouse || 'Main Warehouse'}</td>
                    <td><span class="status-pill ${statusClass}">${typeText}</span></td>
                    <td class="text-strong" style="color:${qtyColor}">${qtyFormatted}</td>
                    <td class="text-dark">${a.reason || '-'}</td>
                    <td class="text-dark">${a.adjustmentNumber || '-'}</td>
                    <td class="text-dark">User</td>
                    <td><div style="display:flex; gap:8px;"><button class="btn-view"><i data-lucide="eye" style="height:16px;"></i></button><button class="btn-more"><i data-lucide="more-vertical" style="height:16px;"></i></button></div></td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;
        if (typeof lucide !== 'undefined') lucide.createIcons();
        filterTable();
    }

    loadBackendAdjustments();

    // Download Button (Visible rows only)
    const downloadBtn = document.getElementById('downloadBtn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            const headers = ['Adjustment ID', 'Date', 'Product', 'Warehouse', 'Type', 'Quantity', 'Reason', 'Reference', 'Created By'];
            const exportRows = [];
            const tbody = document.querySelector('#transfersTable tbody');
            if (tbody) {
                tbody.querySelectorAll('tr').forEach(row => {
                    if (row.style.display !== 'none' && row.cells && row.cells.length >= 9) {
                        exportRows.push([
                            row.cells[0].textContent.trim(),
                            row.cells[1].textContent.trim(),
                            row.cells[2].textContent.replace(/\s+/g, ' ').trim(),
                            row.cells[3].textContent.trim(),
                            row.cells[4].textContent.trim(),
                            row.cells[5].textContent.trim(),
                            row.cells[6].textContent.trim(),
                            row.cells[7].textContent.trim(),
                            row.cells[8].textContent.trim()
                        ]);
                    }
                });
            }
            if (window.QuantixCSV) {
                window.QuantixCSV.exportRows('adjustments.csv', headers, exportRows, { emptyMessage: 'No adjustments available to export.' });
            }
        });
    }

    // Modal and Panel elements
    const transferModal = document.getElementById('transferModal');
    const transferForm = document.getElementById('transferForm');
    const panelOverlay = document.getElementById('panelOverlay');
    const viewPanel = document.getElementById('viewPanel');
    const tbody = document.querySelector('#transfersTable tbody');

    const closeAll = () => {
        if (transferModal) transferModal.classList.remove('active');
        if (viewPanel) viewPanel.classList.remove('active');
        if (panelOverlay) panelOverlay.classList.remove('active');
        currentRowToEdit = null;
    };

    let currentRowToEdit = null;
    const newBtn = document.getElementById('newAdjustmentBtn');
    if (newBtn) {
        newBtn.addEventListener('click', () => {
            currentRowToEdit = null;
            if (transferForm) transferForm.reset();

            let maxId = 0;
            if (tbody) {
                tbody.querySelectorAll('tr[data-id]').forEach(row => {
                    const txt = row.cells[0].textContent.trim();
                    const match = txt.match(/\d+/);
                    if (match) {
                        const id = parseInt(match[0], 10);
                        if (id > maxId) maxId = id;
                    }
                });
            }
            const nextId = maxId + 1;
            const adjIdInput = document.getElementById('adjIdInput');
            if (adjIdInput) {
                adjIdInput.value = `ADJ-${nextId.toString().padStart(4, '0')}`;
            }

            document.getElementById('modalTitle').textContent = 'Add Adjustment';
            document.getElementById('submitAdjustmentBtn').textContent = 'Save Adjustment';
            if (transferModal) transferModal.classList.add('active');
        });
    }

    const closeModal = document.getElementById('closeModal');
    if (closeModal) closeModal.addEventListener('click', closeAll);
    const cancelModal = document.getElementById('cancelModal');
    if (cancelModal) cancelModal.addEventListener('click', closeAll);
    const closePanel = document.getElementById('closePanel');
    if (closePanel) closePanel.addEventListener('click', closeAll);
    if (panelOverlay) panelOverlay.addEventListener('click', closeAll);

    if (transferForm) {
        transferForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('adjIdInput').value || 'ADJ-NEW';
            let date = document.getElementById('adjDateInput').value || new Date().toISOString().split('T')[0];
            const product = document.getElementById('productInput').value || 'Unknown Product';
            const wh = document.getElementById('warehouseInput').value || 'Main Warehouse';
            const type = document.getElementById('typeInput').value || 'Positive';
            let rawQty = Math.abs(parseInt(document.getElementById('qtyInput').value || '1', 10));
            const signedQty = type === 'Positive' ? rawQty : -rawQty;
            const reason = document.getElementById('reasonInput').value || 'Correction';

            try {
                const isEdit = !!(currentRowToEdit && currentRowToEdit.dataset && currentRowToEdit.dataset.id);
                const url = isEdit ? `/api/adjustments/${currentRowToEdit.dataset.id}` : '/api/adjustments';
                const res = await fetch(url, {
                    method: isEdit ? 'PUT' : 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        adjustmentNumber: id,
                        adjustmentDate: date,
                        productName: product,
                        warehouse: wh,
                        quantity: signedQty,
                        reason: reason,
                        status: 'Completed'
                    })
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    alert(err.message || `Error ${isEdit ? 'updating' : 'creating'} adjustment (Check stock or demo read-only)`);
                    return;
                }
                await loadBackendAdjustments();
                closeAll();
            } catch (err) {
                console.error('Error saving adjustment', err);
            }
        });
    }

    document.addEventListener('click', (e) => {
        const btnView = e.target.closest('.btn-view');
        if (btnView) {
            const row = btnView.closest('tr');
            const cells = row.cells;
            const panelBody = document.getElementById('panelBody');
            if (panelBody) {
                panelBody.innerHTML = `
                    <div style="margin-bottom:20px;">
                        <h4 style="font-size:16px; color:#0f172a; margin-bottom:4px;">${cells[0].textContent.trim()}</h4>
                        <span style="font-size:13px; color:#64748b;">${cells[1].textContent.trim()}</span>
                    </div>
                    <div style="background:#f8fafc; border-radius:8px; padding:16px; margin-bottom:16px;">
                        <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                            <span style="color:#64748b; font-size:13px;">Product</span>
                            <span style="color:#0f172a; font-weight:500; font-size:13px;">${cells[2].textContent.replace(/\s+/g, ' ').trim()}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                            <span style="color:#64748b; font-size:13px;">Warehouse</span>
                            <span style="color:#0f172a; font-weight:500; font-size:13px;">${cells[3].textContent.trim()}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                            <span style="color:#64748b; font-size:13px;">Type</span>
                            ${cells[4].innerHTML}
                        </div>
                        <div style="display:flex; justify-content:space-between; border-top:1px solid #e2e8f0; padding-top:12px; margin-top:4px;">
                            <span style="color:#475569; font-weight:600; font-size:13px;">Quantity Adjusted</span>
                            <span style="font-weight:700; font-size:14px;">${cells[5].innerHTML}</span>
                        </div>
                    </div>
                `;
            }
            if (viewPanel) viewPanel.classList.add('active');
            if (panelOverlay) panelOverlay.classList.add('active');
        }

        const btnMore = e.target.closest('.btn-more');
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
                    <i data-lucide="edit" style="width:14px; height:14px;"></i> Edit Adjustment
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
                    document.getElementById('adjIdInput').value = cells[0].textContent.trim();
                    const dateInput = document.getElementById('adjDateInput');
                    if (dateInput) dateInput.value = cells[1].textContent.trim().slice(0, 10);
                    document.getElementById('productInput').value = cells[2].querySelector('.fw-500')?.textContent.trim() || cells[2].textContent.replace(/\s+/g, ' ').trim();
                    document.getElementById('warehouseInput').value = cells[3].textContent.trim();
                    document.getElementById('typeInput').value = cells[4].textContent.trim();
                    document.getElementById('qtyInput').value = cells[5].textContent.replace('+', '').replace('-', '').trim();
                    document.getElementById('reasonInput').value = cells[6].textContent.trim();
                }

                document.getElementById('modalTitle').textContent = 'Edit Adjustment';
                document.getElementById('submitAdjustmentBtn').textContent = 'Save Changes';
                if (transferModal) transferModal.classList.add('active');
                menu.remove();
            });

            menu.querySelector('.delete-btn').addEventListener('click', async (ev) => {
                ev.stopPropagation();
                const tr = btnMore.closest('tr');
                menu.remove();
                if (!confirm("Are you sure you want to delete this adjustment?")) return;
                if (tr && tr.dataset.id) {
                    try {
                        const res = await fetch(`/api/adjustments/${tr.dataset.id}`, { method: 'DELETE' });
                        if (!res.ok) {
                            const err = await res.json().catch(() => ({}));
                            alert(err.message || 'Error deleting adjustment (Demo is read-only)');
                            return;
                        }
                        await loadBackendAdjustments();
                    } catch (err) {
                        console.error('Error deleting adjustment', err);
                    }
                }
            });
        }
    });
});











