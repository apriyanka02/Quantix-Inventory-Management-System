document.addEventListener('DOMContentLoaded', () => {
    try { lucide.createIcons(); } catch(e) {}
    
    // Theme state managed globally by sidebar-loader.js
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    }

    // Duplicate downloadBtn logic removed to prevent SyntaxError
    const closeAllModals = () => {
        const panelOverlay = document.getElementById('panelOverlay');
        if (panelOverlay) {
            panelOverlay.style.display = 'none';
            panelOverlay.innerHTML = '';
            panelOverlay.classList.remove('active');
        }
        const productModal = document.getElementById('productModal');
        if (productModal) productModal.classList.remove('active');
        const editMovementModal = document.getElementById('editMovementModal');
        if (editMovementModal) editMovementModal.classList.remove('active');
    };
    
    const panelOverlay = document.getElementById('panelOverlay');
    if (panelOverlay) panelOverlay.addEventListener('click', (e) => {
        if(e.target === panelOverlay) closeAllModals();
    });

    // Add Product / Stock Entry Modal
    const addProductBtn = document.getElementById('addProductBtn');
    const productModal = document.getElementById('productModal');
    const closeModalBtn = document.getElementById('closeModal');
    const cancelModalBtn = document.getElementById('cancelModal');

    if (addProductBtn) addProductBtn.addEventListener('click', () => {
        if (productModal) productModal.classList.add('active');
        if (panelOverlay) panelOverlay.classList.add('active');
    });

    if (closeModalBtn) closeModalBtn.addEventListener('click', closeAllModals);
    if (cancelModalBtn) cancelModalBtn.addEventListener('click', closeAllModals);

    let editingMovementId = null;
    const editMovementModal = document.getElementById('editMovementModal');
    document.getElementById('closeEditMovementModal')?.addEventListener('click', closeAllModals);
    document.getElementById('cancelEditMovementModal')?.addEventListener('click', closeAllModals);

    document.getElementById('editMovementForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!editingMovementId) return;
        const payload = {
            productName: document.getElementById('emProductName')?.value.trim() || '',
            sku: document.getElementById('emSku')?.value.trim() || '',
            movementType: document.getElementById('emType')?.value || 'Stock In',
            warehouse: document.getElementById('emWarehouse')?.value.trim() || 'Main Warehouse',
            quantityIn: Math.max(0, parseInt(document.getElementById('emQtyIn')?.value || '0', 10) || 0),
            quantityOut: Math.max(0, parseInt(document.getElementById('emQtyOut')?.value || '0', 10) || 0),
            reason: document.getElementById('emReason')?.value.trim() || '',
            referenceNo: document.getElementById('emRef')?.value.trim() || ''
        };
        try {
            const res = await fetch(`/api/stock-movements/${editingMovementId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                alert(err.message || err.error || `Failed to update movement (${res.status})`);
                return;
            }
            editingMovementId = null;
            closeAllModals();
            await fetchMovements();
        } catch (err) {
            console.error('Failed to update stock movement:', err);
            alert('Network error while updating stock movement.');
        }
    });

    document.getElementById('productForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const productName = document.getElementById('pName')?.value.trim();
        const sku = document.getElementById('pSku')?.value.trim();
        const rawQty = parseInt(document.getElementById('pQty')?.value || '0', 10);
        const reason = document.getElementById('pReason')?.value || 'Correction';

        if (!productName || !rawQty) {
            alert('Please enter a product name and non-zero quantity.');
            return;
        }

        const isOut = rawQty < 0;
        const absQty = Math.abs(rawQty);
        try {
            const res = await fetch('/api/stock-movements', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    productName,
                    sku: sku || 'SKU-ADJ',
                    movementType: isOut ? 'Stock Out' : 'Stock In',
                    quantityIn: isOut ? 0 : absQty,
                    quantityOut: isOut ? absQty : 0,
                    warehouse: 'Main Warehouse',
                    reason
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                alert(err.message || 'Error recording movement (Check stock or demo read-only)');
                return;
            }
            closeAllModals();
            fetchMovements();
        } catch (err) {
            console.error('Error recording stock movement', err);
        }
    });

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

    // Download CSV (exports all matching filtered movements from backend)
    const downloadBtn = document.getElementById('downloadBtn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', async () => {
            const headers = ['Type', 'Date', 'Product', 'SKU', 'Reference', 'Warehouse', 'Quantity', 'User', 'Notes'];
            const searchTerm = document.getElementById('tableSearch')?.value || document.getElementById('mainSearch')?.value || '';
            const type = document.getElementById('typeFilter')?.value || '';
            const warehouse = document.getElementById('warehouseFilter')?.value || '';

            try {
                const res = await fetch(`/api/stock-movements?search=${encodeURIComponent(searchTerm)}&type=${encodeURIComponent(type)}&warehouse=${encodeURIComponent(warehouse)}&page=0&size=2000`);
                const data = res.ok ? await res.json() : { content: [] };
                const items = Array.isArray(data.content) ? data.content : [];
                const exportRows = items.map(item => {
                    const qtyText = item.quantityIn && item.quantityIn !== '-' && Number(item.quantityIn) > 0
                        ? `+${item.quantityIn}`
                        : (item.quantityOut && item.quantityOut !== '-' ? `-${item.quantityOut}` : '0');
                    return [
                        item.movementType || '',
                        item.movementDate ? String(item.movementDate).replace('T', ' ').slice(0, 16) : '',
                        item.productName || '',
                        item.sku || '',
                        item.referenceNo || '',
                        item.warehouse || '',
                        qtyText,
                        item.performedBy || '',
                        item.reason || ''
                    ];
                });
                if (window.QuantixCSV) {
                    window.QuantixCSV.exportRows('stock_movements.csv', headers, exportRows, { emptyMessage: 'No stock movements available to export.' });
                }
            } catch (err) {
                console.error('Failed to export stock movements CSV:', err);
                alert('Failed to export stock movements.');
            }
        });
    }

    let currentPage = 0;
    const itemsPerPage = 8;
    let chartInstances = {};

    const getBadgeHtml = (type) => {
        let badgeClass = '';
        let iconHtml = '';
        if (type === 'Stock In') {
            badgeClass = 'badge-in';
            iconHtml = '<i class="fa-solid fa-arrow-up"></i>';
        } else if (type === 'Stock Out') {
            badgeClass = 'badge-out';
            iconHtml = '<i class="fa-solid fa-arrow-down"></i>';
        } else if (type === 'Transfer') {
            badgeClass = 'badge-transfer';
            iconHtml = '<i class="fa-solid fa-right-left"></i>';
        } else if (type === 'Adjustment') {
            badgeClass = 'badge-adjust';
            iconHtml = '<i class="fa-solid fa-pen"></i>';
        }
        return `<span class="badge-move ${badgeClass}">${iconHtml} ${type}</span>`;
    };

    const formatDate = (isoString) => {
        if (!isoString) return '';
        const date = new Date(isoString);
        const day = date.getDate().toString().padStart(2, '0');
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const month = months[date.getMonth()];
        const year = date.getFullYear();
        let hours = date.getHours();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${day} ${month} ${year}<br>${hours.toString().padStart(2, '0')}:${minutes} ${ampm}`;
    };

    const fetchMovements = async () => {
        const searchTerm = document.getElementById('tableSearch')?.value || document.getElementById('mainSearch')?.value || '';
        const type = document.getElementById('typeFilter')?.value || '';
        const warehouse = document.getElementById('warehouseFilter')?.value || '';

        try {
            const res = await fetch(`/api/stock-movements?search=${encodeURIComponent(searchTerm)}&type=${encodeURIComponent(type)}&warehouse=${encodeURIComponent(warehouse)}&page=${currentPage}&size=${itemsPerPage}`);
            if (res.ok) {
                const data = await res.json();
                renderTable(data.content, data.totalElements, data.totalPages, data.number);
            } else {
                renderTable([], 0, 0, currentPage);
            }

            const analyticsRes = await fetch(`/api/stock-movements/analytics?search=${encodeURIComponent(searchTerm)}&type=${encodeURIComponent(type)}&warehouse=${encodeURIComponent(warehouse)}`);
            if (analyticsRes.ok) {
                const analytics = await analyticsRes.json();
                updateAnalytics(analytics);
            } else {
                throw new Error("Analytics API failed");
            }
        } catch (error) {
            console.error('Error fetching movements:', error);
            renderTable([], 0, 0, currentPage);
            updateAnalytics({
                typeSummary: {
                    'Stock In': 0,
                    'Stock Out': 0,
                    'Transfer': 0,
                    'Adjustment': 0,
                    'Total': 0
                }
            });
        }
    };

    window.openMovementDetails = (itemStr) => {
        const item = JSON.parse(decodeURIComponent(itemStr));
        const panelOverlay = document.getElementById('panelOverlay');
        
        const modalHtml = `
            <div style="background:white; width: 450px; border-radius:12px; padding:24px; box-shadow: 0 10px 30px rgba(0,0,0,0.1); margin: 50px auto; position:relative;">
                <button onclick="document.getElementById('panelOverlay').style.display='none'" style="position:absolute; right:20px; top:20px; background:none; border:none; cursor:pointer; font-size:18px; color:#64748b;"><i class="fa-solid fa-xmark"></i></button>
                <h3 style="margin-top:0; font-size:18px; color:#0f172a; border-bottom:1px solid #f1f5f9; padding-bottom:12px; margin-bottom:16px;">Movement Details</h3>
                
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Date & Time</span>
                    <span style="color:#0f172a; font-weight:500; font-size:13px; text-align:right;">${formatDate(item.movementDate)}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Movement Type</span>
                    <span>${getBadgeHtml(item.movementType)}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Product</span>
                    <span style="color:#0f172a; font-weight:500; font-size:13px;">${item.productName}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">SKU</span>
                    <span style="color:#0f172a; font-weight:500; font-size:13px;">${item.sku}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Reference No.</span>
                    <span style="color:#0f172a; font-weight:500; font-size:13px;">${item.referenceNo}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Warehouse</span>
                    <span style="color:#0f172a; font-weight:500; font-size:13px;">${item.warehouse}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Quantity In</span>
                    <span style="color:#10b981; font-weight:600; font-size:13px;">${item.quantityIn || '-'}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Quantity Out</span>
                    <span style="color:#ef4444; font-weight:600; font-size:13px;">${item.quantityOut || '-'}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Balance</span>
                    <span style="color:#0f172a; font-weight:600; font-size:13px;">${item.balance}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Reason</span>
                    <span style="color:#0f172a; font-weight:500; font-size:13px;">${item.reason || '-'}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
                    <span style="color:#64748b; font-size:13px;">Performed By</span>
                    <span style="color:#0f172a; font-weight:500; font-size:13px;">${item.performedBy}</span>
                </div>
            </div>
        `;
        
        panelOverlay.innerHTML = modalHtml;
        panelOverlay.style.display = 'block';
    };

    window.openEditMovement = (itemStr) => {
        const item = JSON.parse(decodeURIComponent(itemStr));
        editingMovementId = item.id;
        if (document.getElementById('emProductName')) document.getElementById('emProductName').value = item.productName || '';
        if (document.getElementById('emSku')) document.getElementById('emSku').value = item.sku || '';
        if (document.getElementById('emType')) document.getElementById('emType').value = item.movementType || 'Stock In';
        if (document.getElementById('emWarehouse')) document.getElementById('emWarehouse').value = item.warehouse || 'Main Warehouse';
        if (document.getElementById('emQtyIn')) document.getElementById('emQtyIn').value = item.quantityIn ?? 0;
        if (document.getElementById('emQtyOut')) document.getElementById('emQtyOut').value = item.quantityOut ?? 0;
        if (document.getElementById('emReason')) document.getElementById('emReason').value = item.reason || '';
        if (document.getElementById('emRef')) document.getElementById('emRef').value = item.referenceNo || '';
        if (editMovementModal) editMovementModal.classList.add('active');
    };

    const renderTable = (data, totalElements, totalPages, number) => {
        const tableBody = document.getElementById('tableBody');
        if (!tableBody) return;
        
        tableBody.innerHTML = '';
        
        if (data.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="12" style="text-align: center; padding: 48px 20px; color: #64748B; font-size: 13.5px;">
                        No stock movements recorded yet in your workspace.
                    </td>
                </tr>
            `;
            const startIdx = document.getElementById('startIdx');
            const endIdx = document.getElementById('endIdx');
            const totalItems = document.getElementById('totalItems');
            if (startIdx) startIdx.textContent = 0;
            if (endIdx) endIdx.textContent = 0;
            if (totalItems) totalItems.textContent = 0;
            renderPagination(0, 0);
            return;
        }

        data.forEach(item => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid #f1f5f9';
            
            const itemJson = encodeURIComponent(JSON.stringify(item));
            
            tr.innerHTML = `
                <td style="padding:14px 10px; color:#475569; font-size:13px; line-height:1.4; white-space:normal; min-width:90px;">${formatDate(item.movementDate)}</td>
                <td style="padding:14px 10px;">${getBadgeHtml(item.movementType)}</td>
                <td style="padding:14px 10px; color:#0f172a; font-weight:500; font-size:13px; white-space:normal;">${item.productName}</td>
                <td style="padding:14px 10px; color:#64748b; font-size:13px;">${item.sku}</td>
                <td style="padding:14px 10px; color:#475569; font-size:13px; white-space:normal;">${item.referenceNo}</td>
                <td style="padding:14px 10px; color:#475569; font-size:13px; white-space:normal;">${item.warehouse}</td>
                <td style="padding:14px 10px; color:#10b981; font-weight:600; font-size:13px; text-align:center;">${item.quantityIn || '-'}</td>
                <td style="padding:14px 10px; color:#ef4444; font-weight:600; font-size:13px; text-align:center;">${item.quantityOut || '-'}</td>
                <td style="padding:14px 10px; color:#0f172a; font-weight:600; font-size:13px; text-align:center;">${item.balance}</td>
                <td style="padding:14px 10px; color:#475569; font-size:13px; white-space:normal;">${item.reason || '-'}</td>
                <td style="padding:14px 10px; color:#475569; font-size:13px; white-space:normal;">${item.performedBy}</td>
                <td style="padding:14px 10px; text-align:center; white-space:nowrap;">
                    <button class="view-btn" onclick="openMovementDetails('${itemJson}')" style="border:none; background:none; color:#6366f1; cursor:pointer; margin-right:6px;" title="View Details">
                        <i data-lucide="eye" style="width:16px; height:16px;"></i>
                    </button>
                    <button class="edit-btn" onclick="openEditMovement('${itemJson}')" style="border:none; background:none; color:#0f172a; cursor:pointer;" title="Edit Movement">
                        <i data-lucide="edit-2" style="width:16px; height:16px;"></i>
                    </button>
                </td>
            `;
            tableBody.appendChild(tr);
        });
        
        try { lucide.createIcons(); } catch(e) {}
        
        // Update pagination labels
        const startIdx = document.getElementById('startIdx');
        const endIdx = document.getElementById('endIdx');
        const totalItems = document.getElementById('totalItems');
        
        const start = number * itemsPerPage;
        const end = start + data.length;
        
        if(startIdx) startIdx.textContent = data.length === 0 ? 0 : start + 1;
        if(endIdx) endIdx.textContent = end;
        if(totalItems) totalItems.textContent = totalElements;
        
        renderPagination(totalPages, number);
    };

    const renderPagination = (totalPages, number) => {
        const paginationControls = document.getElementById('paginationControls');
        if (!paginationControls) return;
        
        let html = `<button class="page-btn" id="prevPage" ${number === 0 ? 'disabled' : ''} style="cursor:pointer; width:32px; height:32px; border-radius:6px; border:1px solid #e2e8f0; background:white; color:#64748b; display:flex; align-items:center; justify-content:center; opacity:${number === 0 ? '0.5' : '1'};"><i class="fa-solid fa-chevron-left"></i></button>`;
        
        for (let i = 0; i < totalPages; i++) {
            if (i === number) {
                html += `<button class="page-btn active" data-page="${i}" style="cursor:pointer; width:32px; height:32px; border-radius:6px; border:none; background:#6366f1; color:white; font-weight:600; display:flex; align-items:center; justify-content:center;">${i+1}</button>`;
            } else {
                html += `<button class="page-btn" data-page="${i}" style="cursor:pointer; width:32px; height:32px; border-radius:6px; border:1px solid #e2e8f0; background:white; color:#0f172a; font-weight:500; display:flex; align-items:center; justify-content:center;">${i+1}</button>`;
            }
        }
        
        html += `<button class="page-btn" id="nextPage" ${number >= totalPages - 1 || totalPages === 0 ? 'disabled' : ''} style="cursor:pointer; width:32px; height:32px; border-radius:6px; border:1px solid #e2e8f0; background:white; color:#64748b; display:flex; align-items:center; justify-content:center; opacity:${number >= totalPages - 1 || totalPages === 0 ? '0.5' : '1'};"><i class="fa-solid fa-chevron-right"></i></button>`;
        
        paginationControls.innerHTML = html;
        
        document.getElementById('prevPage')?.addEventListener('click', () => {
            if (number > 0) { currentPage--; fetchMovements(); }
        });
        
        document.getElementById('nextPage')?.addEventListener('click', () => {
            if (number < totalPages - 1) { currentPage++; fetchMovements(); }
        });
        
        paginationControls.querySelectorAll('button[data-page]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                currentPage = parseInt(e.target.dataset.page);
                fetchMovements();
            });
        });
    };

    const updateAnalytics = (analytics) => {
        if (!analytics.typeSummary) return;

        const ts = analytics.typeSummary;
        
        // Update Chart
        if (chartInstances['movementTypeChart']) {
            const total = ts['Total'] || 1;

            chartInstances['movementTypeChart'].data.datasets[0].data = [
                ts['Stock In'] || 0,
                ts['Stock Out'] || 0,
                ts['Transfer'] || 0,
                ts['Adjustment'] || 0
            ];
            chartInstances['movementTypeChart'].config.plugins[0].total = ts['Total'] || 0;
            // Disable built-in legend
            chartInstances['movementTypeChart'].options.plugins.legend.display = false;
            chartInstances['movementTypeChart'].update();

            // Render custom HTML legend
            const legendContainer = document.getElementById('movementTypeLegend');
            if (legendContainer) {
                const renderLegendRow = (color, name, val) => {
                    const pct = Math.round((val / total) * 100);
                    return `
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px;">
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <div style="width: 10px; height: 10px; border-radius: 50%; background: ${color};"></div>
                                <span style="color: #475569; font-weight: 500;">${name}</span>
                            </div>
                            <span style="color: #0f172a; font-weight: 600;">${pct}% <span style="color: #64748b; font-weight: 500;">(${val.toLocaleString()})</span></span>
                        </div>
                    `;
                };
                legendContainer.innerHTML = 
                    renderLegendRow('#10b981', 'Stock In', ts['Stock In'] || 0) +
                    renderLegendRow('#ef4444', 'Stock Out', ts['Stock Out'] || 0) +
                    renderLegendRow('#6366f1', 'Transfers', ts['Transfer'] || 0) +
                    renderLegendRow('#f59e0b', 'Adjustments', ts['Adjustment'] || 0);
            }
        }

        // Top Reasons update
        const topReasonsList = document.getElementById('topReasonsList');
        if (topReasonsList) {
            topReasonsList.innerHTML = '';
            const total = ts['Total'] || 1;
            const reasons = [
                { name: 'Purchase', val: ts['Stock In'] || 0, icon: 'lock', bg: '#eef2ff', color: '#6366f1' },
                { name: 'Sale', val: ts['Stock Out'] || 0, icon: 'shopping-bag', bg: '#eef2ff', color: '#6366f1' },
                { name: 'Transfer', val: ts['Transfer'] || 0, icon: 'arrow-right-left', bg: '#fff7ed', color: '#f97316' },
                { name: 'Adjustment', val: ts['Adjustment'] || 0, icon: 'edit-2', bg: '#fff7ed', color: '#f97316' }
            ];

            reasons.forEach((reason, idx) => {
                const pct = Math.round((reason.val / total) * 100);
                const borderBottom = idx < reasons.length - 1 ? 'border-bottom: 1px solid #f1f5f9;' : '';
                topReasonsList.innerHTML += `
                    <div class="reason-item" style="display: flex; align-items: center; justify-content: space-between; padding: 8px 0; ${borderBottom}">
                        <div class="reason-left" style="display: flex; align-items: center; gap: 8px;">
                            <div class="reason-icon" style="width: 28px; height: 28px; border-radius: 6px; display: flex; align-items: center; justify-content: center; background: ${reason.bg}; color: ${reason.color}; flex-shrink: 0;"><i data-lucide="${reason.icon}" style="width: 14px; height: 14px;"></i></div>
                            <div class="reason-name" style="font-size: 11px; font-weight: 600; color: #0f172a;">${reason.name}</div>
                        </div>
                        <div style="text-align: right; flex-shrink: 0;">
                            <span class="reason-value" style="font-size: 11px; font-weight: 700; color: #0f172a;">${reason.val.toLocaleString()}</span>
                            <span class="reason-percent" style="font-size: 10px; font-weight: 600; color: #475569; margin-left: 2px;">(${pct}%)</span>
                        </div>
                    </div>
                `;
            });
            if (window.lucide) lucide.createIcons();
        }

        const topProductsList = document.getElementById('topProductsList');
        if (topProductsList) {
            if ((ts['Total'] || 0) === 0) {
                topProductsList.innerHTML = '<div style="padding: 20px; text-align: center; color: #64748B; font-size: 12px;">No product movement history yet.</div>';
            } else {
                const rows = Array.from(document.querySelectorAll('#tableBody tr'));
                const counts = {};
                rows.forEach(r => {
                    if (r.cells && r.cells.length >= 9) {
                        const name = r.cells[2].textContent.trim();
                        const qIn = parseInt(r.cells[6].textContent.trim(), 10) || 0;
                        const qOut = parseInt(r.cells[7].textContent.trim(), 10) || 0;
                        counts[name] = (counts[name] || 0) + qIn + qOut;
                    }
                });
                const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
                if (entries.length === 0) {
                    topProductsList.innerHTML = '<div style="padding: 20px; text-align: center; color: #64748B; font-size: 12px;">No product movement history yet.</div>';
                } else {
                    const maxVal = entries[0][1] || 1;
                    topProductsList.innerHTML = entries.map(([name, count], idx) => {
                        const progressWidth = Math.round((count / maxVal) * 100);
                        const borderBottom = idx < entries.length - 1 ? 'border-bottom: 1px solid #f1f5f9;' : '';
                        return `
                            <div class="product-item" style="display: flex; align-items: center; gap: 8px; padding: 8px 0; ${borderBottom}">
                                <div class="product-icon" style="width: 28px; height: 28px; border-radius: 6px; background: #f8fafc; border: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: center; color: #1e293b; flex-shrink: 0;">
                                    <i data-lucide="package" style="width: 14px; height: 14px;"></i>
                                </div>
                                <div class="product-info" style="width: 75px; flex-shrink: 0;">
                                    <div style="font-size: 10px; font-weight: 600; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${name}</div>
                                </div>
                                <div class="product-bar" style="flex: 1; display: flex; align-items: center; min-width: 40px;">
                                    <div style="width: 100%; height: 6px; background-color: #f1f5f9; border-radius: 4px; overflow: hidden; position: relative;">
                                        <div style="position: absolute; left: 0; top: 0; width: ${progressWidth}%; height: 100%; background-color: #10b981; border-radius: 4px;"></div>
                                    </div>
                                </div>
                                <div class="product-stats" style="text-align: right; width: 30px; flex-shrink: 0;">
                                    <div style="font-size: 10px; font-weight: 700; color: #0f172a;">${count}</div>
                                </div>
                            </div>
                        `;
                    }).join('');
                    if (window.lucide) lucide.createIcons();
                }
            }
        }

        if (chartInstances['movementTrendChart'] && (ts['Total'] || 0) === 0) {
            chartInstances['movementTrendChart'].data.datasets[0].data = [0, 0, 0, 0, 0, 0, 0];
            chartInstances['movementTrendChart'].data.datasets[1].data = [0, 0, 0, 0, 0, 0, 0];
            chartInstances['movementTrendChart'].update();
        }
    };

    const applyFilters = () => {
        currentPage = 0; // reset to first page on filter
        fetchMovements();
    };

    document.getElementById('mainSearch')?.addEventListener('input', applyFilters);
    document.getElementById('tableSearch')?.addEventListener('input', applyFilters);
    document.getElementById('typeFilter')?.addEventListener('change', applyFilters);
    document.getElementById('warehouseFilter')?.addEventListener('change', applyFilters);

    document.getElementById('resetFilters')?.addEventListener('click', () => {
        if(document.getElementById('mainSearch')) document.getElementById('mainSearch').value = '';
        if(document.getElementById('tableSearch')) document.getElementById('tableSearch').value = '';
        if(document.getElementById('typeFilter')) document.getElementById('typeFilter').value = '';
        if(document.getElementById('warehouseFilter')) document.getElementById('warehouseFilter').value = '';
        applyFilters();
    });

    // Chart initialization
    const initCharts = () => {
        // Doughnut Chart
        const movementCtx = document.getElementById('movementTypeChart');
        if (movementCtx) {
            chartInstances['movementTypeChart'] = new Chart(movementCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Stock In', 'Stock Out', 'Transfers', 'Adjustments'],
                    datasets: [{
                        data: [0, 0, 0, 0],
                        backgroundColor: ['#10b981', '#ef4444', '#6366f1', '#f59e0b'],
                        borderWidth: 0,
                        hoverOffset: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '75%',
                    plugins: {
                        legend: {
                            position: 'right',
                            labels: { boxWidth: 10, usePointStyle: true, padding: 20, font: { size: 12, family: "'Poppins', sans-serif" } }
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    return ' ' + context.label + ': ' + context.raw;
                                }
                            }
                        }
                    }
                },
                plugins: [{
                    id: 'centerText',
                    total: 0,
                    beforeDraw: function(chart) {
                        var width = chart.width, height = chart.height, ctx = chart.ctx;
                        ctx.restore();
                        
                        const chartArea = chart.chartArea;
                        const centerX = (chartArea.left + chartArea.right) / 2;
                        const centerY = (chartArea.top + chartArea.bottom) / 2;

                        ctx.textBaseline = "middle";
                        
                        ctx.font = "bold 20px 'Poppins'";
                        ctx.fillStyle = "#0f172a";
                        var text1 = this.total ? this.total.toLocaleString() : "0",
                            textX1 = Math.round(centerX - ctx.measureText(text1).width / 2),
                            textY1 = centerY - 8;
                        ctx.fillText(text1, textX1, textY1);
                        
                        ctx.font = "500 10px 'Poppins'";
                        ctx.fillStyle = "#64748b";
                        var text2 = "Total",
                            textX2 = Math.round(centerX - ctx.measureText(text2).width / 2),
                            textY2 = centerY + 12;
                        ctx.fillText(text2, textX2, textY2);
                        
                        ctx.save();
                    }
                }]
            });
        }

        // Line Chart (Static for reference UI)
        const trendCtx = document.getElementById('movementTrendChart');
        if (trendCtx) {
            chartInstances['movementTrendChart'] = new Chart(trendCtx, {
                type: 'line',
                data: {
                    labels: ['12 Jun', '13 Jun', '14 Jun', '15 Jun', '16 Jun', '17 Jun', '18 Jun'],
                    datasets: [
                        {
                            label: 'Inwards',
                            data: [100, 140, 90, 150, 100, 115, 140],
                            borderColor: '#10b981',
                            backgroundColor: '#10b981',
                            tension: 0.4,
                            borderWidth: 2,
                            pointRadius: 4
                        },
                        {
                            label: 'Outwards',
                            data: [70, 90, 50, 85, 55, 70, 110],
                            borderColor: '#ef4444',
                            backgroundColor: '#ef4444',
                            tension: 0.4,
                            borderWidth: 2,
                            pointRadius: 4
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: {
                        mode: 'index',
                        intersect: false,
                    },
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            grid: { color: '#f1f5f9', drawBorder: false },
                            ticks: { color: '#64748b', font: { size: 10 }, maxTicksLimit: 5 }
                        },
                        x: {
                            grid: { color: '#f1f5f9', drawBorder: false },
                            ticks: { color: '#64748b', font: { size: 10 }, maxRotation: 45, minRotation: 45 }
                        }
                    }
                }
            });
        }
    };
    
    setTimeout(() => {
        try { initCharts(); } catch(e) { console.error('Chart init error', e); }
        fetchMovements();
    }, 100);
});

