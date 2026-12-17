document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();

    // Elements
    const tableBody = document.getElementById('warehouseTableBody');
    const searchInput = document.getElementById('tableSearch');
    const statusFilter = document.getElementById('statusFilter');
    const locationFilter = document.getElementById('locationFilter');
    const resetBtn = document.getElementById('resetFiltersBtn');
    const paginationInfo = document.getElementById('paginationInfo');

    let allWarehouses = [];

    // Fetch data
    async function loadData() {
        try {
            const [statsRes, listRes] = await Promise.all([
                fetch('/api/warehouses/stats'),
                fetch('/api/warehouses')
            ]);
            
            if (statsRes.ok) {
                const stats = await statsRes.json();
                updateStatsCards(stats);
            }

            if (listRes.ok) {
                allWarehouses = await listRes.json();
                allWarehouses.forEach(w => {
                    w.capacity = w.capacity || 0;
                    w.used = w.used || 0;
                    w.available = Math.max(0, w.capacity - w.used);
                    w.utilizationPercentage = w.capacity > 0 ? Math.round((w.used / w.capacity) * 100) : 0;
                });
                populateLocations(allWarehouses);
                renderTable(allWarehouses);
                updateCharts(allWarehouses);
            }
        } catch (error) {
            console.error('Failed to load warehouse data', error);
        }
    }

    function populateLocations(data) {
        const locations = [...new Set(data.map(w => w.location))].sort();
        locations.forEach(loc => {
            const option = document.createElement('option');
            option.value = loc;
            option.textContent = loc;
            locationFilter.appendChild(option);
        });
    }

    function updateStatsCards(stats) {
        document.getElementById('totalWarehouses').textContent = stats.totalWarehouses.toLocaleString();
        document.getElementById('totalCapacity').textContent = stats.totalCapacity.toLocaleString();
        document.getElementById('utilizedCapacity').textContent = stats.utilizedCapacity.toLocaleString();
        document.getElementById('availCapacity').textContent = stats.availableCapacity.toLocaleString();
        
        if (document.getElementById('utilPct')) {
            document.getElementById('utilPct').textContent = stats.utilizationPercentage + '%';
        }
        if (document.getElementById('availPct')) {
            document.getElementById('availPct').textContent = stats.availablePercentage + '%';
        }
        
        // Bottom Panel Stats are now hardcoded in HTML to match mockup design.
        // We removed the elements like statAvgUtil, barUsed, donut-chart, etc.
        // to match the exact visual representation of the reference screenshot.
    }

    function renderTable(data) {
        tableBody.innerHTML = '';
        if (data.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="10" style="text-align:center;">No warehouses found</td></tr>';
            paginationInfo.textContent = `Showing 0 to 0 of 0 items`;
            return;
        }

        data.forEach(w => {
            const tr = document.createElement('tr');
            if (w.id) tr.setAttribute('data-id', w.id);
            
            let statusHtml = '';
            if (w.status === 'Active') {
                statusHtml = `<span class="status-pill status-active">Active</span>`;
            } else {
                statusHtml = `<span class="status-pill status-inactive">Inactive</span>`;
            }
            
            // Determine progress bar color based on percentage
            let barColor = 'fill-purple';
            if (w.utilizationPercentage > 80) barColor = 'fill-red';
            else if (w.utilizationPercentage > 60) barColor = 'fill-orange';
            else if (w.utilizationPercentage > 40) barColor = 'fill-blue';
            else barColor = 'fill-green';

            tr.innerHTML = `
                <td>
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div class="product-img">
                            <i class="fa-solid fa-warehouse"></i>
                        </div>
                        <span style="font-weight: 600; color: #0f172a;">${w.name}</span>
                    </div>
                </td>
                <td style="color:#64748b;">${w.code}</td>
                <td>${w.location}</td>
                <td style="font-weight:500;">${w.capacity.toLocaleString()}</td>
                <td>${w.used.toLocaleString()}</td>
                <td style="color:#64748b;">${w.available.toLocaleString()}</td>
                <td>
                    <div class="utilization-cell">
                        <div class="util-bar-container">
                            <div class="progress-bar-bg">
                                <div class="progress-bar-fill ${barColor}" style="width: ${w.utilizationPercentage}%"></div>
                            </div>
                        </div>
                        <div class="util-text">${w.utilizationPercentage}%</div>
                    </div>
                </td>
                <td>${statusHtml}</td>
                <td>${w.manager}</td>
                <td>
                    <div class="action-buttons">
                        <button class="action-icon view" title="View"><i class="fa-regular fa-eye"></i></button>
                        <button class="action-icon edit" title="Edit"><i class="fa-solid fa-pen"></i></button>
                        <button class="action-icon delete" title="Delete"><i class="fa-regular fa-trash-can"></i></button>
                    </div>
                </td>
            `;
            tableBody.appendChild(tr);
        });
        
        lucide.createIcons();
        attachRowEvents();
    }

    function updateCharts(data) {
        // Top Utilized List
        const topList = document.getElementById('topUtilizedList');
        const barChart = document.getElementById('inventoryBars');
        if (!data || data.length === 0) {
            if (topList) topList.innerHTML = '<div style="color:#94A3B8;font-size:13px;padding:12px 0;">No warehouses configured yet.</div>';
            if (barChart) barChart.innerHTML = '<div style="color:#94A3B8;font-size:13px;padding:12px 0;">No warehouse stock to display.</div>';
            return;
        }
        topList.innerHTML = '';
        
        const sortedDesc = [...data].sort((a,b) => b.utilizationPercentage - a.utilizationPercentage).slice(0, 5);
        sortedDesc.forEach(w => {
            let barColor = '#10b981'; // default green
            if (w.utilizationPercentage >= 70) barColor = '#ef4444'; // red
            else if (w.utilizationPercentage >= 64) barColor = '#f59e0b'; // orange
            else if (w.utilizationPercentage >= 60) barColor = '#eab308'; // yellow
            
            topList.innerHTML += `
                <div style="display: flex; align-items: center; justify-content: space-between;">
                    <span style="font-size: 12px; font-weight: 600; color: #1e293b; width: 100px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${w.name}</span>
                    <div style="flex: 1; margin: 0 12px; height: 6px; background: #f1f5f9; border-radius: 3px; overflow: hidden;">
                        <div style="height: 100%; width: ${w.utilizationPercentage}%; background: ${barColor}; border-radius: 3px;"></div>
                    </div>
                    <span style="font-size: 12px; font-weight: 600; color: #64748b; width: 40px; text-align: right;">${w.utilizationPercentage}%</span>
                </div>
            `;
        });
        
        // Inventory by Warehouse (Horizontal Bars)
        if (barChart) {
            barChart.innerHTML = '';
            const maxUsed = Math.max(...sortedDesc.map(w => w.used), 1);
            sortedDesc.forEach(w => {
                const widthPct = (w.used / maxUsed) * 100;
                barChart.innerHTML += `
                    <div style="display: flex; align-items: center; justify-content: space-between;">
                        <span style="font-size: 12px; font-weight: 600; color: #1e293b; width: 110px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${w.name}</span>
                        <div style="flex: 1; margin: 0 12px; height: 6px; background: #f1f5f9; border-radius: 3px; overflow: hidden;">
                            <div style="height: 100%; width: ${widthPct}%; background: #6366f1; border-radius: 3px;"></div>
                        </div>
                        <span style="font-size: 12px; font-weight: 600; color: #64748b; width: 70px; text-align: right;">${w.used.toLocaleString()} units</span>
                    </div>
                `;
            });
        }
    }

    // Modal Logic
    const warehouseModal = document.getElementById('warehouseModal');
    const deleteModal = document.getElementById('deleteModal');
    const viewPanel = document.getElementById('viewPanel');
    const panelOverlay = document.getElementById('panelOverlay');
    const modalTitle = document.getElementById('modalTitle');
    
    let currentRowToEdit = null;
    let currentRowToDelete = null;

    const closeAll = () => {
        warehouseModal.classList.remove('active');
        deleteModal.classList.remove('active');
        viewPanel.classList.remove('active');
        panelOverlay.classList.remove('active');
        currentRowToEdit = null;
        currentRowToDelete = null;
    };

    document.getElementById('closeModal')?.addEventListener('click', closeAll);
    document.getElementById('cancelModal')?.addEventListener('click', closeAll);
    document.getElementById('closePanel')?.addEventListener('click', closeAll);
    panelOverlay?.addEventListener('click', closeAll);
    document.getElementById('cancelDelete')?.addEventListener('click', closeAll);

    // Save Logic
    document.getElementById('warehouseForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('wName').value;
        const code = document.getElementById('wCode').value;
        const location = document.getElementById('wLocation').value;
        const status = document.getElementById('wStatus').value;
        const capacity = parseInt(document.getElementById('wCapacity').value) || 0;
        const used = parseInt(document.getElementById('wUsed').value) || 0;
        const manager = document.getElementById('wManager').value;

        const reqPayload = {
            name, code, location, status, capacity, used, manager
        };

        try {
            const res = currentRowToEdit
                ? await fetch(`/api/warehouses/${currentRowToEdit.getAttribute('data-id')}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(reqPayload)
                })
                : await fetch('/api/warehouses', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(reqPayload)
                });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                alert(err.message || err.error || `Failed to save warehouse (${res.status})`);
                return;
            }
            closeAll();
            await loadData();
        } catch (err) {
            console.error('Warehouse save error:', err);
            alert('Network error while saving warehouse.');
        }
    });

    // Delete Logic
    document.getElementById('confirmDelete')?.addEventListener('click', async () => {
        if (currentRowToDelete) {
            const id = currentRowToDelete.getAttribute('data-id');
            if (id) {
                try {
                    const res = await fetch(`/api/warehouses/${id}`, { method: 'DELETE' });
                    if (!res.ok) {
                        const err = await res.json().catch(() => ({}));
                        alert(err.message || err.error || `Delete failed (${res.status})`);
                    } else {
                        await loadData();
                    }
                } catch (err) {
                    console.error('Warehouse delete error:', err);
                    alert('Network error while deleting warehouse.');
                }
            }
            currentRowToDelete = null;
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
                modalTitle.textContent = 'Edit Warehouse';
                
                const cells = currentRowToEdit.querySelectorAll('td');
                document.getElementById('wName').value = cells[0].querySelector('span').textContent;
                document.getElementById('wCode').value = cells[1].textContent;
                document.getElementById('wLocation').value = cells[2].textContent;
                document.getElementById('wCapacity').value = cells[3].textContent.replace(/,/g, '');
                document.getElementById('wUsed').value = cells[4].textContent.replace(/,/g, '');
                
                const statusSpan = cells[7].querySelector('span');
                document.getElementById('wStatus').value = statusSpan.textContent.trim();
                
                document.getElementById('wManager').value = cells[8].textContent;
                
                warehouseModal.classList.add('active');
            };
        });

        document.querySelectorAll('.action-icon.view').forEach(btn => {
            btn.onclick = function() {
                const tr = this.closest('tr');
                const cells = tr.querySelectorAll('td');
                
                const name = cells[0].querySelector('span').textContent;
                const code = cells[1].textContent;
                const location = cells[2].textContent;
                const capacity = cells[3].textContent;
                const used = cells[4].textContent;
                const available = cells[5].textContent;
                const utilText = cells[6].querySelector('.util-text').textContent;
                const status = cells[7].innerHTML;
                const manager = cells[8].textContent;

                document.getElementById('panelBody').innerHTML = `
                    <div style="text-align:center; margin-bottom: 24px;">
                        <div class="product-img" style="width:100px; height:100px; font-size:40px; margin:0 auto 16px;">
                            <i class="fa-solid fa-warehouse"></i>
                        </div>
                        <h2 style="font-size:22px; margin-bottom:4px; font-weight:600; color:#0F172A;">${name}</h2>
                        <p style="color:#64748B;">${code}</p>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:20px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Location</span>
                            <span style="font-weight:600; font-size:16px;">${location}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Status</span>
                            ${status}
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Manager</span>
                            <span style="font-weight:500;">${manager}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Capacity</span>
                            <span style="font-weight:500;">${capacity} Units</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Utilization</span>
                            <span style="font-weight:500;">${utilText}</span>
                        </div>
                    </div>
                `;
                
                viewPanel.classList.add('active');
                panelOverlay.classList.add('active');
            };
        });
    };

    // Filter Logic
    function applyFilters() {
        const query = searchInput.value.toLowerCase();
        const status = statusFilter.value;
        const loc = locationFilter.value;
        
        const filtered = allWarehouses.filter(w => {
            const matchesSearch = w.name.toLowerCase().includes(query) || w.code.toLowerCase().includes(query);
            const matchesStatus = status ? w.status === status : true;
            const matchesLoc = loc ? w.location === loc : true;
            return matchesSearch && matchesStatus && matchesLoc;
        });
        
        renderTable(filtered);
    }

    searchInput.addEventListener('input', applyFilters);
    statusFilter.addEventListener('change', applyFilters);
    locationFilter.addEventListener('change', applyFilters);
    
    resetBtn.addEventListener('click', () => {
        searchInput.value = '';
        statusFilter.value = '';
        locationFilter.value = '';
        applyFilters();
    });

    // Theme toggling is handled centrally by sidebar-loader.js

    // Header filter animation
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
        }
    });

    // CSV Download
    document.getElementById('downloadBtn')?.addEventListener('click', () => {
        const headers = ['Warehouse Name', 'Code', 'Location', 'Capacity (Units)', 'Used (Units)', 'Available (Units)', 'Utilization', 'Status', 'Manager'];
        const rows = tableBody?.querySelectorAll('tr') || [];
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
                    row.cells[6].textContent.trim(),
                    row.cells[7].textContent.trim(),
                    row.cells[8].textContent.trim()
                ]);
            }
        });
        if (window.QuantixCSV) {
            window.QuantixCSV.exportRows('warehouses.csv', headers, exportRows, { emptyMessage: 'No warehouses available to export.' });
        }
    });

    // Add warehouse dummy
    document.getElementById('addWarehouseBtn')?.addEventListener('click', () => {
        modalTitle.textContent = 'Add Warehouse';
        document.getElementById('warehouseForm').reset();
        warehouseModal.classList.add('active');
    });

    // Init
    loadData();
});
