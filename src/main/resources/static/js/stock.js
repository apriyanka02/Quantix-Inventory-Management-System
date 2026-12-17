// stock.js
document.addEventListener('DOMContentLoaded', () => {
    try { lucide.createIcons(); } catch(e) {}
    
    // Theme sync with canonical sidebar-loader toggle
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    }
    window.addEventListener('quantix:theme-changed', (e) => {
        const newTheme = e.detail?.theme || 'light';
        if (window.stockAgeChartObj) {
            window.stockAgeChartObj.options.plugins.legend.labels.color = newTheme === 'dark' ? '#f1f5f9' : '#0f172a';
            window.stockAgeChartObj.update();
        }
    });

    // header.js manages #notifBtn and #profileBtn dropdowns globally

    const addStockBtn = document.getElementById('addStockBtn');
    const productModal = document.getElementById('productModal');
    const panelOverlay = document.getElementById('panelOverlay');
    const closeModal = document.getElementById('closeModal');
    const cancelModal = document.getElementById('cancelModal');
    const editStockModal = document.getElementById('editStockModal');
    const closeEditStockModal = document.getElementById('closeEditStockModal');
    const cancelEditStockModal = document.getElementById('cancelEditStockModal');
    const viewPanel = document.getElementById('viewPanel');
    const closePanel = document.getElementById('closePanel');
    const stockPanelBody = document.getElementById('stockPanelBody');
    let editingStockId = null;

    const closeAllModals = () => {
        if (productModal) productModal.classList.remove('active');
        if (editStockModal) editStockModal.classList.remove('active');
        if (viewPanel) viewPanel.classList.remove('active');
        if (panelOverlay) panelOverlay.classList.remove('active');
    };

    if (addStockBtn) addStockBtn.addEventListener('click', () => {
        const modalTitleEl = document.getElementById('modalTitle');
        if (modalTitleEl) modalTitleEl.textContent = 'Adjust Stock';
        document.getElementById('productForm')?.reset();
        if (panelOverlay) panelOverlay.classList.remove('active');
        if (viewPanel) viewPanel.classList.remove('active');
        if (productModal) productModal.classList.add('active');
    });

    if (closeModal) closeModal.addEventListener('click', closeAllModals);
    if (cancelModal) cancelModal.addEventListener('click', closeAllModals);
    if (closeEditStockModal) closeEditStockModal.addEventListener('click', closeAllModals);
    if (cancelEditStockModal) cancelEditStockModal.addEventListener('click', closeAllModals);
    if (closePanel) closePanel.addEventListener('click', closeAllModals);
    if (panelOverlay) panelOverlay.addEventListener('click', closeAllModals);

    // Live Stock Table Data
    let tableData = [];
    let filteredData = [];
    let currentPage = 1;
    const itemsPerPage = 5;

    const tableBody = document.getElementById('tableBody');

    const renderTable = () => {
        if (!tableBody) return;
        tableBody.innerHTML = '';

        if (filteredData.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="10" style="text-align: center; padding: 48px 20px; color: #64748B; font-size: 13.5px;">
                        <i class="fa-solid fa-box-open" style="font-size: 32px; color: #CBD5E1; margin-bottom: 10px; display: block;"></i>
                        No stock records found in your catalog.<br>
                        Add products to view live stock quantities.
                    </td>
                </tr>
            `;
            const startIdx = document.getElementById('startIdx');
            const endIdx = document.getElementById('endIdx');
            const totalProducts = document.getElementById('totalProducts');
            if (startIdx) startIdx.textContent = '0';
            if (endIdx) endIdx.textContent = '0';
            if (totalProducts) totalProducts.textContent = '0';
            const paginationControls = document.getElementById('paginationControls');
            if (paginationControls) paginationControls.innerHTML = '';
            return;
        }
        
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const paginatedData = filteredData.slice(start, end);

        paginatedData.forEach(item => {
            const tr = document.createElement('tr');
            tr.dataset.id = item.id;
            tr.style.borderBottom = '1px solid #f1f5f9';
            
            let statusBg = '#d1fae5', statusColor = '#10b981'; // In Stock
            if (item.lifecycleStatus === 'Inactive') { statusBg = '#fee2e2'; statusColor = '#ef4444'; }
            else if (item.availabilityStatus === 'Low Stock') { statusBg = '#fef3c7'; statusColor = '#f59e0b'; }
            else if (item.availabilityStatus === 'Out of Stock') { statusBg = '#fee2e2'; statusColor = '#ef4444'; }

            const statusBadgeHtml = item.lifecycleStatus === 'Inactive'
                ? `<span style="background:${statusBg}; color:${statusColor}; border-radius:12px; font-size:12px; padding:4px 8px; font-weight:600; white-space:nowrap;">Inactive</span><div style="font-size:10.5px;color:#64748B;margin-top:2px;">${item.availabilityStatus}</div>`
                : `<span style="background:${statusBg}; color:${statusColor}; border-radius:12px; font-size:12px; padding:4px 8px; font-weight:600; white-space:nowrap;">${item.availabilityStatus}</span>`;
            
            let catBg = '#f3e8ff', catColor = '#a855f7'; // Electronics default
            if (item.category === 'Furniture') { catBg = '#d1fae5'; catColor = '#10b981'; }
            if (item.category === 'Accessories') { catBg = '#fef3c7'; catColor = '#f59e0b'; }
            if (item.category === 'Audio') { catBg = '#fae8ff'; catColor = '#d946ef'; }

            tr.innerHTML = `
                <td style="padding:12px 10px;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <i class="fa-solid ${item.img}" style="color:#64748b; font-size:16px; width:18px;"></i>
                        <span style="font-weight:500; font-size:14px; color:var(--text-color); white-space:nowrap;">${item.name}</span>
                    </div>
                </td>
                <td style="padding:12px 10px; font-size:13px; color:#64748b; white-space:nowrap;">${item.sku}</td>
                <td style="padding:12px 10px;"><span style="background:${catBg}; color:${catColor}; border-radius:12px; font-size:12px; padding:4px 8px; font-weight:500; white-space:nowrap;">${item.category}</span></td>
                <td style="padding:12px 10px; text-align:center; font-weight:600; font-size:14px; color:#10b981;">${item.available}</td>
                <td style="padding:12px 10px; text-align:center; font-weight:600; font-size:14px; color:#0f172a;">${item.reserved}</td>
                <td style="padding:12px 10px; text-align:center; font-weight:600; font-size:14px; color:#0f172a;">${item.damaged}</td>
                <td style="padding:12px 10px; text-align:center; font-weight:600; font-size:14px; color:#0f172a;">${item.reorder}</td>
                <td style="padding:12px 10px; text-align:center; font-size:12px; color:#64748b; line-height:1.4;">${item.date}</td>
                <td style="padding:12px 10px; text-align:center;">${statusBadgeHtml}</td>
                <td style="padding:12px 10px; text-align:center;">
                    <div style="display:flex; justify-content:center; gap:8px;">
                        <button class="view" style="border:none; background:none; color:#6366f1; cursor:pointer;" title="View Details"><i data-lucide="eye" style="width:16px; height:16px;"></i></button>
                        <button class="edit" style="border:none; background:none; color:#0f172a; cursor:pointer;" title="Edit Stock"><i data-lucide="edit-2" style="width:16px; height:16px;"></i></button>
                        <button class="delete" style="border:none; background:none; color:#ef4444; cursor:pointer;" title="Delete Stock"><i data-lucide="trash-2" style="width:16px; height:16px;"></i></button>
                    </div>
                </td>
            `;

            tableBody.appendChild(tr);
        });
        
        try { lucide.createIcons(); } catch (e) {}
        
        // Update pagination labels
        const startIdx = document.getElementById('startIdx');
        const endIdx = document.getElementById('endIdx');
        const totalProducts = document.getElementById('totalProducts');
        if(startIdx) startIdx.textContent = filteredData.length === 0 ? 0 : start + 1;
        if(endIdx) endIdx.textContent = Math.min(end, filteredData.length);
        if(totalProducts) totalProducts.textContent = filteredData.length;
        
        // Render pagination controls
        const paginationControls = document.getElementById('paginationControls');
        if (paginationControls) {
            const totalPages = Math.ceil(filteredData.length / itemsPerPage);
            let html = `<button class="page-btn" id="prevPage" ${currentPage === 1 ? 'disabled' : ''} style="cursor:pointer; width:32px; height:32px; border-radius:6px; border:1px solid #e2e8f0; background:white; color:#64748b; display:flex; align-items:center; justify-content:center; opacity:${currentPage === 1 ? '0.5' : '1'};"><i class="fa-solid fa-chevron-left"></i></button>`;
            
            for (let i = 1; i <= totalPages; i++) {
                if (i === currentPage) {
                    html += `<button class="page-btn active" data-page="${i}" style="cursor:pointer; width:32px; height:32px; border-radius:6px; border:none; background:#6366f1; color:white; font-weight:600; display:flex; align-items:center; justify-content:center;">${i}</button>`;
                } else {
                    html += `<button class="page-btn" data-page="${i}" style="cursor:pointer; width:32px; height:32px; border-radius:6px; border:1px solid #e2e8f0; background:white; color:#0f172a; font-weight:500; display:flex; align-items:center; justify-content:center;">${i}</button>`;
                }
            }
            
            html += `<button class="page-btn" id="nextPage" ${currentPage === totalPages || totalPages === 0 ? 'disabled' : ''} style="cursor:pointer; width:32px; height:32px; border-radius:6px; border:1px solid #e2e8f0; background:white; color:#64748b; display:flex; align-items:center; justify-content:center; opacity:${currentPage === totalPages || totalPages === 0 ? '0.5' : '1'};"><i class="fa-solid fa-chevron-right"></i></button>`;
            
            paginationControls.innerHTML = html;
            
            // Re-attach event listeners
            document.getElementById('prevPage')?.addEventListener('click', () => {
                if (currentPage > 1) { currentPage--; renderTable(); }
            });
            
            document.getElementById('nextPage')?.addEventListener('click', () => {
                if (currentPage < totalPages) { currentPage++; renderTable(); }
            });
            
            paginationControls.querySelectorAll('button[data-page]').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    currentPage = parseInt(e.target.dataset.page);
                    renderTable();
                });
            });
        }
    };

    let loadedWarehouses = [];
    let loadedSales = [];

    async function loadLiveStockData() {
        try {
            const [prodRes, whRes, salesRes] = await Promise.all([
                fetch('/api/products'),
                fetch('/api/warehouses').catch(() => null),
                fetch('/api/sales').catch(() => null)
            ]);
            loadedWarehouses = (whRes && whRes.ok) ? await whRes.json() : [];
            loadedSales = (salesRes && salesRes.ok) ? await salesRes.json() : [];

            if (prodRes.ok) {
                const prods = await prodRes.json();
                if (prods && prods.length > 0) {
                    tableData = prods.map(p => {
                        const lifecycleStatus = p.lifecycleStatus || 'Active';
                        const availabilityStatus = p.availabilityStatus || p.status || 'In Stock';
                        let icon = 'fa-box';
                        const cat = (p.category || 'General').toLowerCase();
                        if (cat.includes('elect')) icon = 'fa-laptop';
                        else if (cat.includes('access')) icon = 'fa-plug';
                        else if (cat.includes('furn')) icon = 'fa-chair';

                        return {
                            id: p.id,
                            name: p.name,
                            sku: p.sku || 'SKU-GEN',
                            category: p.category || 'General',
                            warehouse: p.warehouse || 'Main Warehouse',
                            available: p.quantity || 0,
                            reserved: p.reserved ?? 0,
                            damaged: p.damaged ?? 0,
                            reorder: p.threshold || 10,
                            buyPrice: p.buyPrice ?? 0,
                            sellPrice: p.sellPrice ?? 0,
                            lifecycleStatus,
                            availabilityStatus,
                            status: lifecycleStatus === 'Inactive' ? 'Inactive' : availabilityStatus,
                            img: icon,
                            date: 'Live'
                        };
                    });

                    const totalAvail = tableData.reduce((acc, i) => acc + i.available, 0);
                    const totalRes = tableData.reduce((acc, i) => acc + i.reserved, 0);
                    const totalDmg = tableData.reduce((acc, i) => acc + i.damaged, 0);
                    const totalUnits = totalAvail + totalRes + totalDmg;
                    const cardValues = document.querySelectorAll('.summary-cards .card-value');
                    if (cardValues.length >= 4) {
                        cardValues[0].textContent = totalUnits.toLocaleString('en-IN');
                        cardValues[1].textContent = totalAvail.toLocaleString('en-IN');
                        cardValues[2].textContent = totalRes.toLocaleString('en-IN');
                        cardValues[3].textContent = totalDmg.toLocaleString('en-IN');
                    }
                } else {
                    tableData = [];
                    const cardValues = document.querySelectorAll('.summary-cards .card-value');
                    if (cardValues.length >= 4) {
                        cardValues[0].textContent = '0';
                        cardValues[1].textContent = '0';
                        cardValues[2].textContent = '0';
                        cardValues[3].textContent = '0';
                    }
                }

                const catFilterEl = document.getElementById('catFilter');
                if (catFilterEl) {
                    const prevCat = catFilterEl.value;
                    const cats = Array.from(new Set(tableData.map(i => i.category).filter(Boolean))).sort();
                    catFilterEl.innerHTML = '<option value="">All Categories</option>' +
                        cats.map(c => `<option value="${c}">${c}</option>`).join('');
                    if (prevCat && cats.includes(prevCat)) catFilterEl.value = prevCat;
                }
            }
        } catch (e) {
            console.error('Failed to load stock data', e);
        }

        filteredData = [...tableData];
        renderTable();
        if (typeof renderStockAnalytics === 'function') {
            renderStockAnalytics();
        }
    }

    loadLiveStockData();

    console.log("Quantix: Live stock.js script successfully loaded! (v1001)");

    const applyFilters = () => {
        const tSearchVal = document.getElementById('tableSearch')?.value.toLowerCase() || '';
        const mSearchVal = document.getElementById('mainSearch')?.value.toLowerCase() || '';
        const searchTerm = tSearchVal || mSearchVal;
        
        const catFilter = document.getElementById('catFilter')?.value || '';
        const statFilter = document.getElementById('statFilter')?.value || '';
        const sortFilter = document.getElementById('sortFilter')?.value || '';
        
        // 1. Filter
        filteredData = tableData.filter(item => {
            const matchesSearch = item.name.toLowerCase().includes(searchTerm) || item.sku.toLowerCase().includes(searchTerm);
            const matchesCat = catFilter === '' || item.category === catFilter;
            const sTarget = statFilter.trim().toLowerCase();
            const matchesStat = sTarget === '' ||
                (item.lifecycleStatus || 'Active').toLowerCase() === sTarget ||
                (item.availabilityStatus || item.status || '').toLowerCase() === sTarget;
            return matchesSearch && matchesCat && matchesStat;
        });
        
        // 2. Sort
        if (sortFilter === 'name-asc' || sortFilter === '') {
            filteredData.sort((a, b) => a.name.localeCompare(b.name));
        } else if (sortFilter === 'name-desc') {
            filteredData.sort((a, b) => b.name.localeCompare(a.name));
        } else if (sortFilter === 'qty-asc') {
            filteredData.sort((a, b) => a.available - b.available);
        } else if (sortFilter === 'qty-desc') {
            filteredData.sort((a, b) => b.available - a.available);
        }

        currentPage = 1;
        renderTable();
    };

    document.getElementById('tableSearch')?.addEventListener('input', applyFilters);
    document.getElementById('mainSearch')?.addEventListener('input', applyFilters);
    document.getElementById('catFilter')?.addEventListener('change', applyFilters);
    document.getElementById('statFilter')?.addEventListener('change', applyFilters);
    document.getElementById('sortFilter')?.addEventListener('change', applyFilters);

    // Link header filter to table search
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

    // Initial event listeners for hardcoded pagination (if any remain) are removed because renderTable handles it
    // document.getElementById('prevPage')?.addEventListener('click', ...
    // document.getElementById('nextPage')?.addEventListener('click', ...

    document.getElementById('productForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const productName = document.getElementById('pName')?.value.trim() || '';
        const sku = document.getElementById('pSku')?.value.trim() || '';
        const adjQty = parseInt(document.getElementById('pQty')?.value, 10);
        const reason = document.getElementById('pReason')?.value || 'Correction';

        if (!adjQty || adjQty === 0) {
            alert('Please enter a non-zero quantity (positive to add, negative to deduct).');
            return;
        }

        const isOut = adjQty < 0;
        const absQty = Math.abs(adjQty);
        const defaultWh = loadedWarehouses.length > 0 ? loadedWarehouses[0].name : 'Main Warehouse';

        try {
            const res = await fetch('/api/stock-movements', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    productName,
                    sku,
                    movementType: isOut ? 'Stock Out' : 'Stock In',
                    quantityIn: isOut ? 0 : absQty,
                    quantityOut: isOut ? absQty : 0,
                    warehouse: defaultWh,
                    notes: reason
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                alert(err.message || err.error || `Stock adjustment failed (${res.status})`);
                return;
            }
            closeAllModals();
            e.target.reset();
            await loadLiveStockData();
        } catch (err) {
            console.error('Stock adjustment error:', err);
            alert('Network error while saving stock adjustment.');
        }
    });

    document.getElementById('downloadBtn')?.addEventListener('click', () => {
        const headers = ['Product Name', 'SKU', 'Category', 'Available', 'Reserved', 'Damaged', 'Reorder Level', 'Last Updated', 'Lifecycle Status', 'Stock Availability'];
        const rows = filteredData.map(item => [
            item.name,
            item.sku,
            item.category,
            item.available,
            item.reserved,
            item.damaged,
            item.reorder,
            item.date,
            item.lifecycleStatus || 'Active',
            item.availabilityStatus || item.status
        ]);
        if (window.QuantixCSV) {
            window.QuantixCSV.exportRows('stock.csv', headers, rows);
        } else {
            if (rows.length === 0) { alert('No stock records match the current filters to export.'); return; }
            const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
            const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(esc).join(',')).join('\r\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = 'stock.csv';
            document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
        }
    });

    renderTable();

    function renderStockAnalytics() {
        const salesByProd = {};
        loadedSales.forEach(s => {
            if (s.productName) {
                salesByProd[s.productName.toLowerCase()] = (salesByProd[s.productName.toLowerCase()] || 0) + (Number(s.quantity) || 1);
            }
        });

        const fastMovingList = document.getElementById('fastMovingList');
        if (fastMovingList) {
            fastMovingList.innerHTML = '';
            fastMovingList.style.gap = '8px';
            if (tableData.length === 0) {
                fastMovingList.innerHTML = '<div style="color:#94a3b8;font-size:12px;padding:12px 0;">No products available yet.</div>';
            } else {
                const fast = [...tableData]
                    .sort((a, b) => (salesByProd[b.name.toLowerCase()] || b.available) - (salesByProd[a.name.toLowerCase()] || a.available))
                    .slice(0, 5);
                const maxMetric = Math.max(...fast.map(f => salesByProd[f.name.toLowerCase()] || f.available), 1);
                fast.forEach(item => {
                    const sold = salesByProd[item.name.toLowerCase()] || 0;
                    const pct = Math.min(100, Math.round(((sold || item.available) / maxMetric) * 100));
                    const label = sold > 0 ? `${sold} units sold` : `${item.available} in stock`;
                    fastMovingList.innerHTML += `
                        <div class="stock-item-row" style="display:flex; align-items:center; gap:8px; padding:4px 0; width:100%;">
                            <div style="display:flex; align-items:center; gap:8px; flex: 1; min-width: 0;">
                                <div class="stock-item-icon" style="width:24px; height:24px; border-radius:6px; background:#f1f5f9; text-align:center; display:flex; align-items:center; justify-content:center; flex-shrink:0;"><i class="fa-solid ${item.img}" style="color:#64748b; font-size:12px;"></i></div>
                                <div class="stock-item-name" style="font-size:11px; font-weight:600; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${item.name}</div>
                            </div>
                            <div class="stock-item-progress" style="width:40px; height:6px; background:#e2e8f0; border-radius:3px; overflow:hidden; flex-shrink:0;">
                                <div class="stock-item-progress-fill" style="width:${pct}%; height:100%; background:#6366f1; border-radius:3px;"></div>
                            </div>
                            <div class="stock-item-percent" style="font-weight:600; font-size:11px; color:#64748b; white-space:nowrap; flex-shrink:0; text-align:right;">${label}</div>
                        </div>
                    `;
                });
            }
        }

        const slowMovingList = document.getElementById('slowMovingList');
        if (slowMovingList) {
            slowMovingList.innerHTML = '';
            slowMovingList.style.gap = '8px';
            if (tableData.length === 0) {
                slowMovingList.innerHTML = '<div style="color:#94a3b8;font-size:12px;padding:12px 0;">No products available yet.</div>';
            } else {
                const slow = [...tableData]
                    .sort((a, b) => (salesByProd[a.name.toLowerCase()] || 0) - (salesByProd[b.name.toLowerCase()] || 0) || a.available - b.available)
                    .slice(0, 5);
                slow.forEach(item => {
                    const sold = salesByProd[item.name.toLowerCase()] || 0;
                    const label = sold > 0 ? `${sold} units sold` : `${item.available} units idle`;
                    const pct = Math.min(100, Math.max(15, item.available > 0 ? 60 : 25));
                    slowMovingList.innerHTML += `
                        <div style="display:flex; align-items:center; gap:8px; padding:4px 0; width:100%;">
                            <div style="display:flex; align-items:center; gap:8px; flex: 1; min-width: 0;">
                                <div style="width:24px; height:24px; border-radius:6px; background:#f1f5f9; text-align:center; display:flex; align-items:center; justify-content:center; flex-shrink:0;"><i class="fa-solid ${item.img}" style="color:#64748b; font-size:12px;"></i></div>
                                <div style="font-size:11px; font-weight:600; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${item.name}</div>
                            </div>
                            <div style="width:40px; height:6px; background:#e2e8f0; border-radius:3px; overflow:hidden; flex-shrink:0;">
                                <div style="width:${pct}%; height:100%; background:#f59e0b; border-radius:3px;"></div>
                            </div>
                            <div style="font-weight:600; font-size:11px; color:#64748b; white-space:nowrap; flex-shrink:0; text-align:right;">${label}</div>
                        </div>
                    `;
                });
            }
        }

        const shelfList = document.getElementById('shelfList');
        if (shelfList) {
            shelfList.innerHTML = '';
            if (loadedWarehouses.length === 0) {
                shelfList.innerHTML = '<div style="color:#94a3b8;font-size:12px;padding:12px 0;">No warehouses configured yet.</div>';
            } else {
                loadedWarehouses.slice(0, 5).forEach(w => {
                    const cap = Number(w.capacity) || 0;
                    const used = Number(w.used) || 0;
                    const pct = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;
                    const color = pct > 80 ? '#ef4444' : '#10b981';
                    shelfList.innerHTML += `
                        <div style="display:flex; align-items:center; gap:12px; padding:4px 0; width:100%; overflow:hidden;">
                            <div style="display:flex; align-items:center; gap:8px; width:90px; flex-shrink:0;">
                                <i class="fa-solid fa-box" style="color:#64748b; font-size:14px; width:16px; text-align:center;"></i>
                                <div style="font-size:12px; font-weight:600; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${w.name}</div>
                            </div>
                            <div style="flex:1; min-width:50px; height:6px; background:#e2e8f0; border-radius:3px; overflow:hidden;">
                                <div style="width:${pct}%; height:100%; background:${color}; border-radius:3px;"></div>
                            </div>
                            <div style="font-weight:700; font-size:14px; color:#0f172a; width:35px; text-align:right; flex-shrink:0;">${pct}%</div>
                        </div>
                    `;
                });
            }
        }

        const reorderList = document.getElementById('reorderList');
        if (reorderList) {
            reorderList.innerHTML = '';
            const needsReorder = tableData.filter(i => i.available <= i.reorder).slice(0, 5);
            if (tableData.length === 0) {
                reorderList.innerHTML = '<div style="color:#94a3b8;font-size:12px;padding:12px 0;">No products in workspace yet.</div>';
            } else if (needsReorder.length === 0) {
                reorderList.innerHTML = '<div style="color:#10b981;font-size:12px;padding:12px 0;">All products are above reorder levels.</div>';
            } else {
                needsReorder.forEach(item => {
                    const need = Math.max(1, item.reorder - item.available);
                    reorderList.innerHTML += `
                        <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:600; color:#475569; margin-bottom:8px; width:100%;">
                            <div style="flex:1.5; font-weight:600; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; padding-right:4px;">${item.name}</div>
                            <div style="flex:1; text-align:center; flex-shrink:0;">${item.available}</div>
                            <div style="flex:1; text-align:center; flex-shrink:0;">${item.reorder}</div>
                            <div style="flex:1; text-align:right; color:#ef4444; flex-shrink:0;">+${need}</div>
                        </div>
                    `;
                });
            }
        }

        const ctx = document.getElementById('stockAgeChart');
        if (ctx && typeof Chart !== 'undefined') {
            const inStock = tableData.filter(i => (i.lifecycleStatus || 'Active') === 'Active' && i.availabilityStatus === 'In Stock').length;
            const low = tableData.filter(i => (i.lifecycleStatus || 'Active') === 'Active' && i.availabilityStatus === 'Low Stock').length;
            const out = tableData.filter(i => (i.lifecycleStatus || 'Active') === 'Active' && i.availabilityStatus === 'Out of Stock').length;
            const inactive = tableData.filter(i => i.lifecycleStatus === 'Inactive').length;
            const isEmpty = tableData.length === 0;
            const chartVals = isEmpty ? [1] : [inStock, low, inactive, out];
            const chartColors = isEmpty ? ['#e2e8f0'] : ['#10b981', '#f59e0b', '#3b82f6', '#ef4444'];
            const chartLabels = isEmpty ? ['No Stock'] : ['In Stock', 'Low Stock', 'Inactive', 'Out of Stock'];

            if (window.stockAgeChartObj) {
                window.stockAgeChartObj.data.labels = chartLabels;
                window.stockAgeChartObj.data.datasets[0].data = chartVals;
                window.stockAgeChartObj.data.datasets[0].backgroundColor = chartColors;
                window.stockAgeChartObj.update();
            } else {
                window.stockAgeChartObj = new Chart(ctx, {
                    type: 'doughnut',
                    data: {
                        labels: chartLabels,
                        datasets: [{
                            data: chartVals,
                            backgroundColor: chartColors,
                            borderWidth: 0,
                            cutout: '75%'
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { display: false }
                        }
                    }
                });
            }
        }

        updateStockAccuracyUI();
    }

    function updateStockAccuracyUI() {
        const exp = document.getElementById('saExpected');
        const act = document.getElementById('saActual');
        const diff = document.getElementById('saDiff');
        const acc = document.getElementById('saAccText');
        const bar = document.getElementById('saAccBar');
        if (!exp || !act || !diff || !acc || !bar) return;

        const totalUnits = tableData.reduce((accSum, i) => accSum + i.available, 0);
        if (tableData.length === 0) {
            exp.textContent = '0';
            act.textContent = '0';
            diff.textContent = '0';
            diff.style.color = '#64748b';
            acc.textContent = '0%';
            bar.style.width = '0%';
            return;
        }
        exp.textContent = totalUnits.toLocaleString('en-IN');
        act.textContent = totalUnits.toLocaleString('en-IN');
        diff.textContent = '0';
        diff.style.color = '#10b981';
        acc.textContent = '100%';
        bar.style.width = '100%';
        bar.style.background = '#10b981';
    }

    document.getElementById('editStockForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (editingStockId == null) return;
        const existing = tableData.find(i => String(i.id) === String(editingStockId));
        const payload = {
            name: document.getElementById('eName')?.value.trim() || '',
            sku: document.getElementById('eSku')?.value.trim() || '',
            category: document.getElementById('eCategory')?.value.trim() || 'General',
            warehouse: document.getElementById('eWarehouse')?.value || 'Main Warehouse',
            quantity: Math.max(0, parseInt(document.getElementById('eAvailable')?.value, 10) || 0),
            reserved: Math.max(0, parseInt(document.getElementById('eReserved')?.value, 10) || 0),
            damaged: Math.max(0, parseInt(document.getElementById('eDamaged')?.value, 10) || 0),
            threshold: Math.max(0, parseInt(document.getElementById('eReorder')?.value, 10) || 0),
            lifecycleStatus: document.getElementById('eStatus')?.value || 'Active',
            buyPrice: existing ? existing.buyPrice : 0,
            sellPrice: existing ? existing.sellPrice : 0
        };

        try {
            const res = await fetch(`/api/products/${editingStockId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                alert(err.message || err.error || `Failed to update stock (${res.status})`);
                return;
            }
            editingStockId = null;
            closeAllModals();
            await loadLiveStockData();
        } catch (err) {
            console.error('Edit stock failed:', err);
            alert('Network error while updating stock.');
        }
    });

    if (tableBody) {
        tableBody.addEventListener('click', async (e) => {
            const btn = e.target.closest('button');
            if (!btn) return;
            const tr = btn.closest('tr');
            const itemId = tr?.dataset?.id;
            const item = tableData.find(i => String(i.id) === String(itemId));
            if (!item) return;

            if (btn.classList.contains('view')) {
                if (stockPanelBody) {
                    stockPanelBody.innerHTML = `
                        <div style="display:flex; flex-direction:column; gap:18px;">
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #F1F5F9; padding-bottom:10px;">
                                <span style="color:#64748B; font-size:13px;">Product</span>
                                <span style="font-weight:600; color:#0F172A;">${item.name}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #F1F5F9; padding-bottom:10px;">
                                <span style="color:#64748B; font-size:13px;">SKU</span>
                                <span style="color:#0F172A;">${item.sku}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #F1F5F9; padding-bottom:10px;">
                                <span style="color:#64748B; font-size:13px;">Category</span>
                                <span style="color:#0F172A;">${item.category}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #F1F5F9; padding-bottom:10px;">
                                <span style="color:#64748B; font-size:13px;">Warehouse</span>
                                <span style="color:#0F172A;">${item.warehouse}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #F1F5F9; padding-bottom:10px;">
                                <span style="color:#64748B; font-size:13px;">Available Stock</span>
                                <span style="font-weight:600; color:#10b981;">${item.available}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #F1F5F9; padding-bottom:10px;">
                                <span style="color:#64748B; font-size:13px;">Reserved Stock</span>
                                <span style="font-weight:600; color:#f59e0b;">${item.reserved}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #F1F5F9; padding-bottom:10px;">
                                <span style="color:#64748B; font-size:13px;">Damaged Stock</span>
                                <span style="font-weight:600; color:#ef4444;">${item.damaged}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #F1F5F9; padding-bottom:10px;">
                                <span style="color:#64748B; font-size:13px;">Reorder Level</span>
                                <span style="color:#0F172A;">${item.reorder}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #F1F5F9; padding-bottom:10px;">
                                <span style="color:#64748B; font-size:13px;">Lifecycle / Availability</span>
                                <span style="font-weight:600; color:#0F172A;">${item.lifecycleStatus} (${item.availabilityStatus})</span>
                            </div>
                        </div>
                    `;
                }
                if (viewPanel) viewPanel.classList.add('active');
                if (panelOverlay) panelOverlay.classList.add('active');
            } else if (btn.classList.contains('edit')) {
                editingStockId = item.id;
                document.getElementById('eName').value = item.name || '';
                document.getElementById('eSku').value = item.sku || '';
                document.getElementById('eCategory').value = item.category || 'General';
                document.getElementById('eAvailable').value = item.available ?? 0;
                document.getElementById('eReserved').value = item.reserved ?? 0;
                document.getElementById('eDamaged').value = item.damaged ?? 0;
                document.getElementById('eReorder').value = item.reorder ?? 10;
                document.getElementById('eStatus').value = item.lifecycleStatus || 'Active';

                const whSelect = document.getElementById('eWarehouse');
                if (whSelect) {
                    const whNames = Array.from(new Set([
                        'Main Warehouse',
                        ...loadedWarehouses.map(w => w.name).filter(Boolean),
                        item.warehouse
                    ].filter(Boolean)));
                    whSelect.innerHTML = whNames.map(n => `<option value="${n}">${n}</option>`).join('');
                    whSelect.value = item.warehouse || 'Main Warehouse';
                }

                if (panelOverlay) panelOverlay.classList.remove('active');
                if (viewPanel) viewPanel.classList.remove('active');
                if (editStockModal) editStockModal.classList.add('active');
            } else if (btn.classList.contains('delete')) {
                if (!confirm(`Delete stock item "${item.name}"?`)) return;
                try {
                    const res = await fetch(`/api/products/${item.id}`, { method: 'DELETE' });
                    if (!res.ok) {
                        const err = await res.json().catch(() => ({}));
                        alert(err.message || err.error || `Failed to delete stock item (${res.status})`);
                        return;
                    }
                    await loadLiveStockData();
                } catch (err) {
                    console.error('Delete stock failed:', err);
                    alert('Network error while deleting stock item.');
                }
            }
        });
    }

    // Stock Accuracy Filter Logic
    const saFilter = document.getElementById('stockAccuracyFilter');
    if (saFilter) {
        saFilter.addEventListener('change', updateStockAccuracyUI);
    }
});
