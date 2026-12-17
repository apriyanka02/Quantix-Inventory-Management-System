document.addEventListener("DOMContentLoaded", () => {
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // header.js manages #notifBtn and #profileBtn dropdowns globally

    // Modals
    const addProductBtn = document.getElementById('addProductBtn');
    const productModal = document.getElementById('productModal');
    const panelOverlay = document.getElementById('panelOverlay');
    const closeModal = document.getElementById('closeModal');
    const cancelModal = document.getElementById('cancelModal');

    const viewPanel = document.getElementById('viewPanel');
    const panelBody = document.getElementById('panelBody');
    const closePanel = document.getElementById('closePanel');

    const closeAllModals = () => {
        if (productModal) productModal.classList.remove('active');
        if (viewPanel) viewPanel.classList.remove('active');
        if (panelOverlay) panelOverlay.classList.remove('active');
    };

    let loadedProducts = [];
    let loadedWarehouses = [];
    let editingProductId = null;

    const populateWarehouseModalOptions = (selectedWh) => {
        const whSelect = document.getElementById('pWarehouse');
        if (!whSelect) return;
        const names = loadedWarehouses.map(w => w.name).filter(Boolean);
        if (!names.includes('Main Warehouse')) names.unshift('Main Warehouse');
        if (selectedWh && !names.includes(selectedWh)) names.push(selectedWh);
        whSelect.innerHTML = names.map(n => `<option value="${n}">${n}</option>`).join('');
        whSelect.value = selectedWh && names.includes(selectedWh) ? selectedWh : names[0];
    };

    if (closePanel) closePanel.addEventListener('click', closeAllModals);

    if (addProductBtn) {
        addProductBtn.addEventListener('click', () => {
            editingProductId = null;
            const modalTitleEl = document.getElementById('modalTitle');
            if (modalTitleEl) modalTitleEl.textContent = 'Stock Entry';
            document.getElementById('productForm')?.reset();
            const catEl = document.getElementById('pCategory');
            const resEl = document.getElementById('pReserved');
            const dmgEl = document.getElementById('pDamaged');
            if (catEl) catEl.value = 'General';
            if (resEl) resEl.value = '0';
            if (dmgEl) dmgEl.value = '0';
            populateWarehouseModalOptions(loadedWarehouses.length > 0 ? loadedWarehouses[0].name : 'Main Warehouse');
            if (productModal) productModal.classList.add('active');
            if (panelOverlay) panelOverlay.classList.add('active');
        });
    }

    if (closeModal) closeModal.addEventListener('click', closeAllModals);
    if (cancelModal) cancelModal.addEventListener('click', closeAllModals);
    if (panelOverlay) panelOverlay.addEventListener('click', closeAllModals);

    // Search and Filter logic
    const tableSearch = document.getElementById('tableSearch');
    const mainSearch = document.getElementById('mainSearch');
    const warehouseFilter = document.getElementById('warehouseFilter');
    const statFilter = document.getElementById('statFilter');
    const sortFilter = document.getElementById('sortFilter');
    const tableBody = document.querySelector('.inventory-table tbody');

    const filterTable = () => {
        const tSearchVal = tableSearch ? tableSearch.value.toLowerCase().replace(/\s+/g, '') : '';
        const mSearchVal = mainSearch ? mainSearch.value.toLowerCase().replace(/\s+/g, '') : '';
        const searchTerm = tSearchVal || mSearchVal;
        
        const warehouseValue = warehouseFilter ? warehouseFilter.value : '';
        const statValue = statFilter ? statFilter.value : '';
        const rows = Array.from(tableBody.querySelectorAll('tr'));
        
        rows.forEach(row => {
            const cols = row.querySelectorAll('td');
            if (cols.length >= 6) {
                const nameRaw = cols[0].textContent;
                const warehouseRaw = cols[1].textContent.trim();
                const statRaw = cols[5].textContent.trim();

                const name = nameRaw.toLowerCase().replace(/\s+/g, '');

                const matchSearch = name.includes(searchTerm);
                const matchWarehouse = warehouseValue === '' || warehouseRaw === warehouseValue;
                const matchStat = statValue === '' ||
                    statRaw === statValue ||
                    row.getAttribute('data-lifecycle') === statValue ||
                    row.getAttribute('data-availability') === statValue;

                if (matchSearch && matchWarehouse && matchStat) {
                    row.style.display = '';
                } else {
                    row.style.display = 'none';
                }
            }
        });
    };

    if (tableSearch) tableSearch.addEventListener('input', filterTable);
    if (mainSearch) mainSearch.addEventListener('input', filterTable);
    if (warehouseFilter) warehouseFilter.addEventListener('change', filterTable);
    if (statFilter) statFilter.addEventListener('change', filterTable);

    // Initial calculation on load
    setTimeout(filterTable, 100);

    // Sorting
    if (sortFilter) {
        sortFilter.addEventListener('change', () => {
            const val = sortFilter.value;
            const rowsArray = Array.from(tableBody.querySelectorAll('tr'));
            
            rowsArray.sort((a, b) => {
                const nameA = a.cells[0].textContent.trim().toLowerCase();
                const nameB = b.cells[0].textContent.trim().toLowerCase();
                
                const qtyA = parseInt(a.cells[2].textContent.replace(/[^0-9]/g, '')) || 0;
                const qtyB = parseInt(b.cells[2].textContent.replace(/[^0-9]/g, '')) || 0;
                
                if (val === 'az') return nameA.localeCompare(nameB);
                if (val === 'za') return nameB.localeCompare(nameA);
                if (val === 'qty_asc') return qtyA - qtyB;
                if (val === 'qty_desc') return qtyB - qtyA;
                return 0;
            });
            
            rowsArray.forEach(row => tableBody.appendChild(row));
        });
    }

    const headerFilterBtn = document.getElementById('headerFilterBtn');
    if (headerFilterBtn) {
        headerFilterBtn.addEventListener('click', () => {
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
            }
        });
    }

    // Export CSV
    const downloadBtn = document.getElementById('downloadBtn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            const headers = ['Product', 'Warehouse', 'Available', 'Reserved', 'Damaged', 'Lifecycle Status', 'Stock Availability'];
            const bodyRows = Array.from(document.querySelectorAll('.inventory-table tbody tr'));
            const csvRows = bodyRows
                .filter(row => row.style.display !== 'none' && row.cells && row.cells.length >= 6)
                .map(row => [
                    row.cells[0].innerText.trim(),
                    row.cells[1].innerText.trim(),
                    row.cells[2].innerText.trim(),
                    row.cells[3].innerText.trim(),
                    row.cells[4].innerText.trim(),
                    row.getAttribute('data-lifecycle') || 'Active',
                    row.getAttribute('data-availability') || row.cells[5].innerText.trim()
                ]);
            if (window.QuantixCSV) {
                window.QuantixCSV.exportRows('inventory.csv', headers, csvRows);
            } else {
                if (csvRows.length === 0) { alert('No inventory records match the current filters to export.'); return; }
                const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
                const csv = '\uFEFF' + [headers, ...csvRows].map(r => r.map(esc).join(',')).join('\r\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a'); a.href = url; a.download = 'inventory.csv';
                document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
            }
        });
    }

    // Donut Chart Initialization
    const ctx = document.getElementById('stockStatusChart');
    if (ctx) {
        window.stockStatusChartObj = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['No Data'],
                datasets: [{
                    data: [1],
                    backgroundColor: ['#e2e8f0'],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '80%',
                plugins: {
                    legend: { display: false },
                    tooltip: { enabled: true }
                },
                animation: {
                    animateScale: true,
                    animateRotate: true
                }
            }
        });
    }

    // View All links
    document.querySelectorAll('.view-all').forEach(link => {
        const cardTitle = link.closest('.card')?.querySelector('.card-title')?.textContent?.trim() || '';
        const dest = cardTitle.includes('Movement') ? 'stock-movements.html' : 'stock.html';
        link.setAttribute('href', dest);
    });

    // Table Action Buttons
    document.addEventListener('click', () => {
        document.querySelectorAll('.options-dropdown.active').forEach(d => d.classList.remove('active'));
    });

    function attachInventoryRowEvents() {
        const actionBtns = document.querySelectorAll('.action-buttons button');
        actionBtns.forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const icon = btn.querySelector('i')?.getAttribute('data-lucide') || btn.querySelector('svg')?.getAttribute('class') || '';
                const tr = btn.closest('tr');
                const prodId = tr?.getAttribute('data-id');

                if (btn.classList.contains('options-btn') || icon.includes('more-horizontal') || icon.includes('lucide-more-horizontal')) {
                    const dropdown = btn.closest('.action-buttons').querySelector('.options-dropdown');
                    const isActive = dropdown?.classList.contains('active');
                    document.querySelectorAll('.dropdown-menu').forEach(d => d.classList.remove('active'));
                    if (!isActive && dropdown) dropdown.classList.add('active');
                } else if (btn.classList.contains('view-btn') || icon.includes('eye') || icon.includes('lucide-eye')) {
                    const matched = loadedProducts.find(p => String(p.id) === String(prodId));
                    const prodName = matched ? matched.name : tr.cells[0].innerText.trim();
                    const warehouse = matched ? (matched.warehouse || 'Main Warehouse') : tr.cells[1].innerText.trim();
                    const available = matched ? (matched.quantity ?? 0) : tr.cells[2].innerText.trim();
                    const reserved = matched ? (matched.reserved ?? 0) : tr.cells[3].innerText.trim();
                    const damaged = matched ? (matched.damaged ?? 0) : tr.cells[4].innerText.trim();
                    const statusHtml = tr.cells[5].innerHTML;
                    const category = matched?.category || 'General';
                    const sku = matched?.sku || '-';

                    if (panelBody) {
                        panelBody.innerHTML = `
                            <div style="display:flex; flex-direction:column; gap:20px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                    <span style="color:#64748B; font-size:14px;">Product Name</span>
                                    <span style="font-weight:600; color:#0F172A;">${prodName}</span>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                    <span style="color:#64748B; font-size:14px;">SKU / Category</span>
                                    <span style="color:#0F172A;">${sku} • ${category}</span>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                    <span style="color:#64748B; font-size:14px;">Warehouse</span>
                                    <span style="color:#0F172A;">${warehouse}</span>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                    <span style="color:#64748B; font-size:14px;">Status</span>
                                    ${statusHtml}
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                    <span style="color:#64748B; font-size:14px;">Available</span>
                                    <span style="font-weight:600; color:#05cd99;">${available}</span>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                    <span style="color:#64748B; font-size:14px;">Reserved</span>
                                    <span style="font-weight:600; color:#f59e0b;">${reserved}</span>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                                    <span style="color:#64748B; font-size:14px;">Damaged</span>
                                    <span style="font-weight:600; color:#ee5d50;">${damaged}</span>
                                </div>
                            </div>
                        `;
                    }

                    if (viewPanel) viewPanel.classList.add('active');
                    if (panelOverlay) panelOverlay.classList.add('active');
                }
            };
        });

        document.querySelectorAll('.inventory-table .inv-edit-item').forEach(item => {
            item.onclick = (e) => {
                e.stopPropagation();
                item.closest('.options-dropdown')?.classList.remove('active');
                const tr = item.closest('tr');
                const prodId = tr?.getAttribute('data-id');
                const matched = loadedProducts.find(p => String(p.id) === String(prodId));
                if (!matched) return;

                editingProductId = matched.id;
                const modalTitleEl = document.getElementById('modalTitle');
                if (modalTitleEl) modalTitleEl.textContent = 'Edit Inventory Item';
                document.getElementById('pName').value = matched.name || '';
                document.getElementById('pSku').value = matched.sku || '';
                document.getElementById('pQuantity').value = matched.quantity ?? 0;
                document.getElementById('pStatus').value = matched.lifecycleStatus || 'Active';
                if (document.getElementById('pCategory')) document.getElementById('pCategory').value = matched.category || 'General';
                if (document.getElementById('pReserved')) document.getElementById('pReserved').value = matched.reserved ?? 0;
                if (document.getElementById('pDamaged')) document.getElementById('pDamaged').value = matched.damaged ?? 0;
                populateWarehouseModalOptions(matched.warehouse || 'Main Warehouse');

                if (productModal) productModal.classList.add('active');
                if (panelOverlay) panelOverlay.classList.add('active');
            };
        });

        document.querySelectorAll('.inventory-table .inv-delete-item').forEach(item => {
            item.onclick = async (e) => {
                e.stopPropagation();
                item.closest('.options-dropdown')?.classList.remove('active');
                const tr = item.closest('tr');
                const prodId = tr?.getAttribute('data-id');
                const prodName = tr?.cells[0]?.innerText.trim() || 'this item';
                if (!prodId || !confirm(`Delete "${prodName}" from inventory?`)) return;

                try {
                    const res = await fetch(`/api/products/${prodId}`, { method: 'DELETE' });
                    if (!res.ok) {
                        const err = await res.json().catch(() => ({}));
                        alert(err.message || err.error || `Failed to delete item (${res.status})`);
                        return;
                    }
                    await loadInventoryData();
                } catch (err) {
                    console.error('Inventory delete failed:', err);
                    alert('Network error while deleting inventory item.');
                }
            };
        });
    }

    document.getElementById('productForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('pName')?.value.trim() || '';
        const sku = document.getElementById('pSku')?.value.trim() || '';
        const quantity = Math.max(0, parseInt(document.getElementById('pQuantity')?.value, 10) || 0);
        const lifecycleStatus = document.getElementById('pStatus')?.value || 'Active';
        const warehouse = document.getElementById('pWarehouse')?.value || 'Main Warehouse';
        const category = document.getElementById('pCategory')?.value.trim() || 'General';
        const reserved = Math.max(0, parseInt(document.getElementById('pReserved')?.value, 10) || 0);
        const damaged = Math.max(0, parseInt(document.getElementById('pDamaged')?.value, 10) || 0);

        const existing = editingProductId != null ? loadedProducts.find(p => String(p.id) === String(editingProductId)) : null;
        const payload = {
            name,
            sku,
            category,
            buyPrice: existing ? (existing.buyPrice ?? 0) : 0,
            sellPrice: existing ? (existing.sellPrice ?? 0) : 0,
            quantity,
            threshold: existing ? (existing.threshold ?? 10) : 10,
            lifecycleStatus,
            warehouse,
            reserved,
            damaged
        };

        try {
            const url = editingProductId != null ? `/api/products/${editingProductId}` : '/api/products';
            const method = editingProductId != null ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                alert(err.message || err.error || `Failed to save item (${res.status})`);
                return;
            }
            editingProductId = null;
            closeAllModals();
            e.target.reset();
            await loadInventoryData();
        } catch (err) {
            console.error('Inventory item save failed:', err);
            alert('Network error while saving item.');
        }
    });

    async function loadInventoryData() {
        try {
            const [prodRes, whRes, movRes, transRes, adjRes] = await Promise.all([
                fetch('/api/products'),
                fetch('/api/warehouses'),
                fetch('/api/stock-movements?page=0&size=200').catch(() => null),
                fetch('/api/stock-transfers').catch(() => null),
                fetch('/api/adjustments').catch(() => null)
            ]);
            const products = prodRes.ok ? await prodRes.json() : [];
            const warehouses = whRes.ok ? await whRes.json() : [];
            loadedProducts = products;
            loadedWarehouses = warehouses;
            populateWarehouseModalOptions();
            const movPage = (movRes && movRes.ok) ? await movRes.json() : null;
            const movements = movPage ? (movPage.content || []) : [];
            const transfers = (transRes && transRes.ok) ? await transRes.json() : [];
            const adjustments = (adjRes && adjRes.ok) ? await adjRes.json() : [];

            if (warehouseFilter) {
                const whNames = Array.from(new Set([
                    ...warehouses.map(w => w.name).filter(Boolean),
                    ...products.map(p => p.warehouse || 'Main Warehouse').filter(Boolean)
                ]));
                warehouseFilter.innerHTML = '<option value="">All Warehouses</option>' +
                    whNames.map(n => `<option value="${n}">${n}</option>`).join('');
            }

            const totalItems = products.reduce((acc, p) => acc + (p.quantity || 0), 0);
            const totalVal = products.reduce((acc, p) => acc + ((p.buyPrice || p.sellPrice || 0) * (p.quantity || 0)), 0);
            const activeList = products.filter(p => (p.lifecycleStatus || 'Active') !== 'Inactive');
            const inactiveCount = products.length - activeList.length;
            const inStockCount = activeList.filter(p => (p.availabilityStatus || p.status) === 'In Stock').length;
            const lowCount = activeList.filter(p => (p.availabilityStatus || p.status) === 'Low Stock').length;
            const outCount = activeList.filter(p => (p.availabilityStatus || p.status) === 'Out of Stock').length;
            const healthPct = activeList.length === 0 ? 0 : Math.round((inStockCount / activeList.length) * 100);

            const statValues = document.querySelectorAll('.stat-card .stat-value');
            if (statValues.length >= 4) {
                statValues[0].textContent = totalItems.toLocaleString('en-IN');
                statValues[1].textContent = warehouses.length;
                statValues[2].textContent = '₹ ' + totalVal.toLocaleString('en-IN');
                statValues[3].textContent = activeList.length === 0 ? '0%' : `${healthPct}%`;
            }
            const healthBadge = document.querySelector('.stat-card .status-badge');
            if (healthBadge) {
                if (products.length === 0) healthBadge.textContent = 'Empty';
                else if (activeList.length === 0) healthBadge.textContent = 'All Inactive';
                else if (healthPct >= 80) healthBadge.textContent = 'Excellent';
                else if (healthPct >= 50) healthBadge.textContent = 'Moderate';
                else healthBadge.textContent = 'Low';
            }

            // Update Stock Status Donut
            const donutValEl = document.querySelector('.donut-inner .val');
            if (donutValEl) donutValEl.textContent = totalItems.toLocaleString('en-IN');
            if (window.stockStatusChartObj) {
                if (products.length === 0) {
                    window.stockStatusChartObj.data.labels = ['No Data'];
                    window.stockStatusChartObj.data.datasets[0].data = [1];
                    window.stockStatusChartObj.data.datasets[0].backgroundColor = ['#e2e8f0'];
                } else {
                    window.stockStatusChartObj.data.labels = ['In Stock', 'Low Stock', 'Inactive', 'Out of Stock'];
                    window.stockStatusChartObj.data.datasets[0].data = [inStockCount, lowCount, inactiveCount, outCount];
                    window.stockStatusChartObj.data.datasets[0].backgroundColor = ['#05cd99', '#f59e0b', '#ee5d50', '#a855f7'];
                }
                window.stockStatusChartObj.update();
            }
            const legendSpans = document.querySelectorAll('.donut-legend-grid .legend-row > span');
            if (legendSpans.length >= 4) {
                const denom = products.length || 1;
                legendSpans[0].textContent = products.length ? Math.round((inStockCount / denom) * 100) + '%' : '0%';
                legendSpans[1].textContent = products.length ? Math.round((lowCount / denom) * 100) + '%' : '0%';
                legendSpans[2].textContent = products.length ? Math.round((inactiveCount / denom) * 100) + '%' : '0%';
                legendSpans[3].textContent = products.length ? Math.round((outCount / denom) * 100) + '%' : '0%';
            }

            // Update Warehouse Utilization
            const utilList = document.querySelector('.utilization-list');
            if (utilList) {
                if (warehouses.length === 0) {
                    utilList.innerHTML = '<div style="color:#94a3b8;font-size:13px;padding:18px 0;text-align:center;">No warehouses configured yet.</div>';
                } else {
                    utilList.innerHTML = warehouses.slice(0, 4).map(w => {
                        const cap = Number(w.capacity) || 0;
                        const used = Number(w.used) || 0;
                        const pct = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;
                        return `
                            <div class="utilization-item">
                                <div class="util-icon"><i data-lucide="building"></i></div>
                                <div class="util-info">
                                    <div class="util-header">
                                        <span>${w.name}</span>
                                        <span>${pct}%</span>
                                    </div>
                                    <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
                                </div>
                            </div>
                        `;
                    }).join('');
                }
            }

            // Update Recent Stock Movements
            const timelineContainer = document.querySelector('.timeline-container');
            if (timelineContainer) {
                if (movements.length === 0) {
                    timelineContainer.innerHTML = '<div style="color:#94a3b8;font-size:13px;padding:18px 0;text-align:center;">No stock movements recorded yet.</div>';
                } else {
                    timelineContainer.innerHTML = movements.slice(0, 5).map(m => {
                        const isIn = (m.movementType || '').toLowerCase().includes('in') || (m.quantityIn || 0) > 0;
                        const qtyStr = isIn ? `+${m.quantityIn || 0}` : `-${m.quantityOut || 0}`;
                        const iconBg = isIn ? 'bg-light-green' : 'bg-light-red';
                        const iconName = isIn ? 'arrow-up' : 'arrow-down';
                        return `
                            <div class="timeline-item">
                                <div class="timeline-icon ${iconBg}"><i data-lucide="${iconName}" style="width:16px;height:16px"></i></div>
                                <div class="timeline-content">
                                    <div>
                                        <div class="timeline-title">${m.movementType || 'Movement'}</div>
                                        <div class="timeline-subtitle">${m.productName || m.sku || 'Product'}</div>
                                    </div>
                                    <div style="text-align:right">
                                        <div class="timeline-amount" style="color:#1a1e29">${qtyStr}</div>
                                        <div class="timeline-subtitle">${m.warehouse || ''}</div>
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('');
                }
            }

            // Update Heatmap message if no warehouses
            const heatmapGrid = document.querySelector('.heatmap-grid');
            if (heatmapGrid && warehouses.length === 0) {
                heatmapGrid.innerHTML = '<div style="color:#94a3b8;font-size:13px;padding:24px;text-align:center;">Add warehouses to inspect zone utilization heatmap.</div>';
            }

            // Update Bottom Activity Row
            const bcValues = document.querySelectorAll('.bottom-stats .bc-value');
            if (bcValues.length >= 4) {
                const stockInSum = movements.reduce((s, m) => s + (Number(m.quantityIn) || 0), 0);
                const stockOutSum = movements.reduce((s, m) => s + (Number(m.quantityOut) || 0), 0);
                bcValues[0].textContent = stockInSum;
                bcValues[1].textContent = stockOutSum;
                bcValues[2].textContent = Array.isArray(transfers) ? transfers.length : 0;
                bcValues[3].textContent = Array.isArray(adjustments) ? adjustments.length : 0;
            }

            const startEl = document.getElementById('invStartIdx');
            const endEl = document.getElementById('invEndIdx');
            const totEl = document.getElementById('invTotalItems');
            if (startEl) startEl.textContent = products.length === 0 ? '0' : '1';
            if (endEl) endEl.textContent = products.length;
            if (totEl) totEl.textContent = products.length;

            const paginationDiv = document.querySelector('.inventory-table-card .pagination');
            if (paginationDiv) {
                paginationDiv.innerHTML = products.length > 0 ? '<button class="page-btn active">1</button>' : '';
            }

            if (!tableBody) return;

            if (products.length === 0) {
                tableBody.innerHTML = `
                    <tr>
                        <td colspan="7" style="text-align: center; padding: 48px 20px; color: #64748B; font-size: 13.5px;">
                            <i class="fa-solid fa-box-open" style="font-size: 32px; color: #CBD5E1; margin-bottom: 10px; display: block;"></i>
                            No inventory items found in your workspace.<br>
                            Click <strong>Add Product</strong> above to add your first inventory item.
                        </td>
                    </tr>
                `;
                if (typeof lucide !== 'undefined') lucide.createIcons();
                return;
            }

            const defaultWh = warehouses.length > 0 ? warehouses[0].name : 'Main Warehouse';
            tableBody.innerHTML = products.map(p => {
                const lifecycle = p.lifecycleStatus || 'Active';
                const availability = p.availabilityStatus || p.status || 'In Stock';
                const rowWh = (p.warehouse && p.warehouse.trim()) ? p.warehouse : defaultWh;
                const reservedQty = p.reserved ?? 0;
                const damagedQty = p.damaged ?? 0;
                let badgeClass = 'status-healthy';
                if (lifecycle === 'Inactive') badgeClass = 'status-critical';
                else if (availability === 'Low Stock') badgeClass = 'status-low';
                else if (availability === 'Out of Stock') badgeClass = 'status-critical';

                const statusCellHtml = lifecycle === 'Inactive'
                    ? `<span class="status-badge status-critical">Inactive</span> <span style="font-size:11px;color:#64748B;">(${availability})</span>`
                    : `<span class="status-badge ${badgeClass}">${availability}</span>`;

                return `
                    <tr data-id="${p.id}" data-lifecycle="${lifecycle}" data-availability="${availability}">
                        <td>
                            <div class="product-cell">
                                <div class="prod-img"><i data-lucide="package"></i></div>
                                ${p.name}
                            </div>
                        </td>
                        <td>${rowWh}</td>
                        <td>${p.quantity || 0}</td>
                        <td>${reservedQty}</td>
                        <td>${damagedQty}</td>
                        <td>${statusCellHtml}</td>
                        <td>
                            <div class="action-buttons" style="position:relative; overflow:visible;">
                                <button class="view-btn" title="View"><i data-lucide="eye"></i></button>
                                <button class="options-btn" title="Edit / Delete"><i data-lucide="more-horizontal"></i></button>
                                <div class="dropdown-menu options-dropdown" style="position:absolute; right:0; top:100%; min-width:140px; z-index:100;">
                                    <div class="dropdown-item inv-edit-item" style="cursor:pointer;"><i data-lucide="edit-2" style="width:16px; height:16px; margin-right:8px;"></i> Edit</div>
                                    <div class="dropdown-divider"></div>
                                    <div class="dropdown-item text-danger inv-delete-item" style="cursor:pointer;"><i data-lucide="trash-2" style="width:16px; height:16px; margin-right:8px;"></i> Delete</div>
                                </div>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');

            if (typeof lucide !== 'undefined') lucide.createIcons();
            attachInventoryRowEvents();
            filterTable();
        } catch (e) {
            console.error('Failed to load inventory data', e);
        }
    }

    loadInventoryData();
    attachInventoryRowEvents();

    // Heatmap Dropdown
    const heatmapDropdownBtn = document.querySelector('.heatmap-dropdown-btn');
    if (heatmapDropdownBtn) {
        heatmapDropdownBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const dropdown = heatmapDropdownBtn.querySelector('.heatmap-dropdown');
            const isActive = dropdown?.classList.contains('active');
            document.querySelectorAll('.dropdown-menu').forEach(d => d.classList.remove('active'));
            if (!isActive && dropdown) dropdown.classList.add('active');
        });

        // Handle item selection
        const heatmapItems = heatmapDropdownBtn.querySelectorAll('.dropdown-item');
        const heatmapSpan = heatmapDropdownBtn.querySelector('span');
        heatmapItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation(); // prevent toggling the dropdown again
                heatmapSpan.innerText = item.innerText.trim();
                heatmapDropdownBtn.querySelector('.heatmap-dropdown').classList.remove('active');
                // Add a small visual feedback of loading
                const originalText = heatmapSpan.innerText;
                heatmapSpan.innerText = "Loading...";
                
                const cells = document.querySelectorAll('.heatmap-cell:not(.hm-header)');
                cells.forEach(c => {
                    c.style.opacity = '0.5';
                    c.style.transition = 'opacity 0.3s ease, background-color 0.3s ease';
                });

                setTimeout(() => {
                    heatmapSpan.innerText = originalText;
                    
                    // Shuffle heatmap colors to simulate different warehouse data
                    const classes = ['hm-green', 'hm-yellow', 'hm-red'];
                    cells.forEach(c => {
                        c.classList.remove('hm-green', 'hm-yellow', 'hm-red');
                        
                        // Weighted random (mostly green/yellow)
                        const rand = Math.random();
                        let newClass = 'hm-green';
                        if (rand > 0.5 && rand <= 0.85) newClass = 'hm-yellow';
                        else if (rand > 0.85) newClass = 'hm-red';
                        
                        c.classList.add(newClass);
                        c.style.opacity = '1';
                    });
                }, 500);
            });
        });
    }

    // Row options dropdown actions are bound dynamically in attachInventoryRowEvents()

    // Heatmap Cells Interactivity
    const heatmapCells = document.querySelectorAll('.heatmap-cell:not(.hm-header)');
    heatmapCells.forEach((cell) => {
        cell.style.cursor = 'pointer';
        cell.addEventListener('click', (e) => {
            const row = cell.closest('.heatmap-row');
            const zoneLabel = row.querySelector('.heatmap-label').innerText;
            
            const cellsInRow = Array.from(row.children);
            const index = cellsInRow.indexOf(cell);
            const warehouses = ['W-A', 'W-B', 'W-C', 'W-D'];
            const warehouse = warehouses[index - 1] || 'Unknown';
            
            let status = 'Unknown';
            let statusColor = '#64748B';
            if (cell.classList.contains('hm-green')) {
                status = 'High Capacity (70-100%)';
                statusColor = '#05cd99';
            } else if (cell.classList.contains('hm-yellow')) {
                status = 'Medium Capacity (30-70%)';
                statusColor = '#f59e0b';
            } else if (cell.classList.contains('hm-red')) {
                status = 'Low Capacity (0-30%)';
                statusColor = '#ee5d50';
            }

            if (panelBody) {
                panelBody.innerHTML = `
                    <div style="display:flex; flex-direction:column; gap:24px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Location</span>
                            <span style="font-weight:600; color:#0F172A;">Zone ${zoneLabel}, ${warehouse}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Capacity Status</span>
                            <span style="font-weight:600; color:${statusColor};">${status}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Last Audited</span>
                            <span style="color:#0F172A;">Today, 08:00 AM</span>
                        </div>
                        <p style="font-size:13px; color:#64748B; line-height:1.6; margin-top:12px;">
                            This zone contains mixed category items. Click "View Full Details" to see the complete list of SKUs located in this specific warehouse section.
                        </p>
                        <button class="btn btn-primary" style="width:100%; justify-content:center; margin-top:8px;" onclick="window.location.href='warehouses.html'">View Full Details</button>
                    </div>
                `;
            }

            if (viewPanel) viewPanel.classList.add('active');
            if (panelOverlay) panelOverlay.classList.add('active');
        });
    });
});
