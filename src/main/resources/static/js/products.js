document.addEventListener('DOMContentLoaded', () => {
    // Modals (header.js owns #notifBtn & #profileBtn)
    const productModal = document.getElementById('productModal');
    const deleteModal = document.getElementById('deleteModal');
    const viewPanel = document.getElementById('viewPanel');
    const panelOverlay = document.getElementById('panelOverlay');
    
    const addProductBtn = document.getElementById('addProductBtn');
    const productForm = document.getElementById('productForm');
    const modalTitle = document.getElementById('modalTitle');
    
    const closeModalBtn = document.getElementById('closeModal');
    const cancelModalBtn = document.getElementById('cancelModal');
    const cancelDeleteBtn = document.getElementById('cancelDelete');
    const confirmDeleteBtn = document.getElementById('confirmDelete');
    const closePanelBtn = document.getElementById('closePanel');

    let currentRowToEdit = null;
    let currentRowToDelete = null;

    // Open Add Modal
        addProductBtn.addEventListener('click', () => {
        modalTitle.textContent = 'Add Product';
        productForm.reset();
        
        let maxId = 0;
        const tbody = document.querySelector('tbody');
        if (tbody) {
            tbody.querySelectorAll('tr').forEach(row => {
                if (!row.cells || row.cells.length < 4) return;
                const txt = row.cells[3].textContent.trim();
                const match = txt.match(/\d+/);
                if (match) {
                    const id = parseInt(match[0], 10);
                    if (id > maxId) maxId = id;
                }
            });
        }
        const nextId = maxId + 1;
        const pSkuInput = document.getElementById('pSku');
        if (pSkuInput) {
            pSkuInput.value = `SKU-${nextId.toString().padStart(3, '0')}`;
        }

        currentRowToEdit = null;
        productModal.classList.add('active');
    });

    // Close Modals & Panel
    const closeAll = () => {
        productModal.classList.remove('active');
        deleteModal.classList.remove('active');
        viewPanel.classList.remove('active');
        panelOverlay.classList.remove('active');
    };

    closeModalBtn.addEventListener('click', closeAll);
    cancelModalBtn.addEventListener('click', closeAll);
    cancelDeleteBtn.addEventListener('click', closeAll);
    closePanelBtn.addEventListener('click', closeAll);
    panelOverlay.addEventListener('click', closeAll);

    // Save Product
    productForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('pName').value.trim();
        const sku = document.getElementById('pSku').value.trim();
        const category = document.getElementById('pCategory').value.trim();
        const price = document.getElementById('pPrice').value;
        const quantity = document.getElementById('pQuantity').value;
        const lifecycleStatus = document.getElementById('pStatus')?.value || 'Active';
        const desc = document.getElementById('pDesc').value.trim();

        const reqPayload = {
            name,
            sku,
            category,
            buyPrice: parseFloat(price) || 0,
            sellPrice: parseFloat(price) || 0,
            quantity: parseInt(quantity, 10) || 0,
            threshold: 10,
            lifecycleStatus,
            description: desc
        };

        try {
            let res;
            if (currentRowToEdit) {
                const id = currentRowToEdit.getAttribute('data-id');
                if (!id) return;
                res = await fetch(`/api/products/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(reqPayload)
                });
            } else {
                res = await fetch('/api/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(reqPayload)
                });
            }

            if (!res.ok) {
                let errMsg = `Request failed (${res.status})`;
                try {
                    const errBody = await res.json();
                    errMsg = errBody.message || errBody.error || errMsg;
                } catch (_) {}
                alert(errMsg);
                return;
            }

            closeAll();
            await loadBackendProducts();
        } catch (err) {
            console.error('Product save error:', err);
            alert('Network error while saving product.');
        }
    });

    // Delete Logic
    confirmDeleteBtn.addEventListener('click', async () => {
        if (currentRowToDelete) {
            const id = currentRowToDelete.getAttribute('data-id');
            if (id) {
                try {
                    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
                    if (!res.ok) {
                        let errMsg = `Delete failed (${res.status})`;
                        try {
                            const errBody = await res.json();
                            errMsg = errBody.message || errBody.error || errMsg;
                        } catch (_) {}
                        alert(errMsg);
                    } else {
                        await loadBackendProducts();
                    }
                } catch (err) {
                    console.error('Product delete error:', err);
                    alert('Network error while deleting product.');
                }
            }
            currentRowToDelete = null;
        }
        closeAll();
    });

    // Table Actions (Edit, Delete, View)
    const attachRowEvents = () => {
        document.querySelectorAll('.row-checkbox').forEach(cb => {
            cb.onchange = () => {
                if(window.updateBulkActions) window.updateBulkActions();
            };
        });

        document.querySelectorAll('.action-icon.delete').forEach(btn => {
            btn.onclick = function() {
                currentRowToDelete = this.closest('tr');
                deleteModal.classList.add('active');
            };
        });

        document.querySelectorAll('.action-icon.edit').forEach(btn => {
            btn.onclick = function() {
                currentRowToEdit = this.closest('tr');
                modalTitle.textContent = 'Edit Product';
                
                const cells = currentRowToEdit.querySelectorAll('td');
                document.getElementById('pName').value = cells[2].textContent.trim();
                document.getElementById('pSku').value = cells[3].textContent.trim();
                const catSelect = document.getElementById('pCategory');
                const catText = cells[4].textContent.trim();
                if (catSelect && catText && !Array.from(catSelect.options).some(o => o.value.toLowerCase() === catText.toLowerCase())) {
                    const opt = document.createElement('option');
                    opt.value = catText;
                    opt.textContent = catText;
                    catSelect.appendChild(opt);
                }
                if (catSelect) {
                    const matchedCat = Array.from(catSelect.options).find(o => o.value.toLowerCase() === catText.toLowerCase());
                    catSelect.value = matchedCat ? matchedCat.value : catText;
                }
                document.getElementById('pPrice').value = cells[5].textContent.replace(/[^\d.]/g, '');
                document.getElementById('pQuantity').value = cells[6].textContent.trim();
                const statusSelect = document.getElementById('pStatus');
                const lifecycleVal = currentRowToEdit.getAttribute('data-lifecycle') || 'Active';
                if (statusSelect) {
                    const matchedStat = Array.from(statusSelect.options).find(o => o.value.toLowerCase() === lifecycleVal.toLowerCase());
                    statusSelect.value = matchedStat ? matchedStat.value : 'Active';
                }
                
                const hiddenDesc = cells[8] ? cells[8].textContent : '';
                document.getElementById('pDesc').value = hiddenDesc;
                
                productModal.classList.add('active');
            };
        });

        document.querySelectorAll('.action-icon.view').forEach(btn => {
            btn.onclick = function() {
                const tr = this.closest('tr');
                const cells = tr.querySelectorAll('td');
                
                const name = cells[2].textContent;
                const sku = cells[3].textContent;
                const cat = cells[4].innerHTML;
                const price = cells[5].textContent;
                const qty = cells[6].textContent;
                const lifecycle = tr.getAttribute('data-lifecycle') || 'Active';
                const availability = tr.getAttribute('data-availability') || cells[7].textContent.trim();
                const desc = cells[8] ? cells[8].textContent : 'No description available.';

                const lifecycleBadge = lifecycle === 'Inactive'
                    ? '<span class="status-badge out-of-stock">Inactive</span>'
                    : '<span class="status-badge in-stock">Active</span>';
                let availClass = 'in-stock';
                if (availability.toLowerCase().includes('low')) availClass = 'low-stock';
                else if (availability.toLowerCase().includes('out')) availClass = 'out-of-stock';
                const availBadge = `<span class="status-badge ${availClass}">${availability}</span>`;

                document.getElementById('panelBody').innerHTML = `
                    <div style="text-align:center; margin-bottom: 24px;">
                        <div class="product-img" style="width:100px; height:100px; font-size:40px; margin:0 auto 16px;">
                            <i class="fa-solid fa-box"></i>
                        </div>
                        <h2 style="font-size:22px; margin-bottom:4px; font-weight:600; color:#0F172A;">${name}</h2>
                        <p style="color:#64748B;">${sku}</p>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:20px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Price</span>
                            <span style="font-weight:600; font-size:16px;">${price}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Category</span>
                            ${cat}
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Lifecycle Status</span>
                            ${lifecycleBadge}
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Stock Availability</span>
                            ${availBadge}
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #F1F5F9; padding-bottom:12px;">
                            <span style="color:#64748B; font-size:14px;">Quantity</span>
                            <span style="font-weight:500;">${qty} Units</span>
                        </div>
                        <div>
                            <span style="color:#64748B; font-size:14px; display:block; margin-bottom:8px;">Description</span>
                            <p style="font-size:14px; line-height:1.6; color:#334155;">${desc}</p>
                        </div>
                    </div>
                `;
                
                viewPanel.classList.add('active');
                panelOverlay.classList.add('active');
            };
        });
    };

    async function loadBackendProducts() {
        try {
            const [statsRes, listRes, catRes] = await Promise.all([
                fetch('/api/products/stats'),
                fetch('/api/products'),
                fetch('/api/categories').catch(() => null)
            ]);

            if (statsRes.ok) {
                const stats = await statsRes.json();
                const cardValues = document.querySelectorAll('.summary-cards .card-value');
                if (cardValues.length >= 4) {
                    cardValues[0].textContent = stats.totalProducts ?? 0;
                    cardValues[1].textContent = stats.totalCategories ?? 0;
                    cardValues[2].textContent = stats.lowStock ?? 0;
                    cardValues[3].textContent = stats.outOfStock ?? 0;
                }
            }

            const products = listRes.ok ? await listRes.json() : [];
            const apiCategories = (catRes && catRes.ok) ? await catRes.json() : [];

            const categoryNames = Array.from(new Set([
                ...apiCategories.map(c => c.name).filter(Boolean),
                ...products.map(p => p.category).filter(Boolean)
            ])).sort((a, b) => a.localeCompare(b));

            const catFilterEl = document.getElementById('catFilter');
            if (catFilterEl) {
                const prevCat = catFilterEl.value;
                const urlCat = new URLSearchParams(window.location.search).get('category');
                catFilterEl.innerHTML = '<option value="">All Categories</option>' +
                    categoryNames.map(c => `<option value="${c}">${c}</option>`).join('');
                const targetCat = prevCat || urlCat || '';
                if (targetCat) {
                    const match = Array.from(catFilterEl.options).find(o => o.value.toLowerCase() === targetCat.toLowerCase());
                    if (match) catFilterEl.value = match.value;
                }
            }

            const pCategoryEl = document.getElementById('pCategory');
            if (pCategoryEl) {
                const modalCats = categoryNames.length > 0 ? categoryNames : ['Electronics', 'Furniture', 'Sports', 'General'];
                const prevModalCat = pCategoryEl.value;
                pCategoryEl.innerHTML = modalCats.map(c => `<option value="${c}">${c}</option>`).join('');
                if (prevModalCat && modalCats.includes(prevModalCat)) {
                    pCategoryEl.value = prevModalCat;
                }
            }

            if (listRes.ok) {
                renderProductTable(products);
            }
        } catch (e) {
            console.error('Failed to load products', e);
        }
    }

    function renderProductTable(products) {
        const tableBody = document.getElementById('tableBody');
        if (!tableBody) return;

        if (!products || products.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 48px 20px; color: #64748B; font-size: 13.5px;">
                        <i class="fa-solid fa-box-open" style="font-size: 32px; color: #CBD5E1; margin-bottom: 10px; display: block;"></i>
                        No products found in your inventory catalog.<br>
                        Click <strong>Add Product</strong> above to add your first item.
                    </td>
                </tr>
            `;
            const startEl = document.getElementById('startIdx');
            const endEl = document.getElementById('endIdx');
            const totalEl = document.getElementById('totalProducts');
            if (startEl) startEl.textContent = '0';
            if (endEl) endEl.textContent = '0';
            if (totalEl) totalEl.textContent = '0';
            const pageControls = document.querySelector('.pagination-controls');
            if (pageControls) pageControls.innerHTML = '';
            return;
        }

        tableBody.innerHTML = products.map(p => {
            const category = p.category || 'General';
            let catClass = 'electronics';
            if (category.toLowerCase() === 'accessories') catClass = 'accessories';

            const lifecycle = p.lifecycleStatus || 'Active';
            const availability = p.availabilityStatus || p.status || 'In Stock';
            let availClass = 'in-stock';
            if (availability.toLowerCase().includes('low')) availClass = 'low-stock';
            else if (availability.toLowerCase().includes('out')) availClass = 'out-of-stock';

            const statusHtml = lifecycle === 'Inactive'
                ? `<div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start;">
                        <span class="status-badge out-of-stock">Inactive</span>
                        <span style="font-size:11px;color:#64748B;">${availability}</span>
                   </div>`
                : `<span class="status-badge ${availClass}">${availability}</span>`;

            const price = p.sellPrice != null ? p.sellPrice : (p.buyPrice != null ? p.buyPrice : 0);
            const qty = p.quantity != null ? p.quantity : 0;
            const desc = p.description || '';

            return `
                <tr data-id="${p.id}" data-lifecycle="${lifecycle}" data-availability="${availability}">
                    <td><input type="checkbox" class="row-checkbox"></td>
                    <td><div class="product-img"><i class="fa-solid fa-box"></i></div></td>
                    <td class="fw-500">${p.name || ''}</td>
                    <td class="text-gray">${p.sku || ''}</td>
                    <td><span class="cat-tag ${catClass}">${category}</span></td>
                    <td class="fw-500">₹${price}</td>
                    <td>${qty}</td>
                    <td>${statusHtml}</td>
                    <td style="display:none;" class="desc-hidden">${desc}</td>
                    <td>
                        <div class="action-buttons">
                            <button class="action-icon view" title="View"><i class="fa-regular fa-eye"></i></button>
                            <button class="action-icon edit" title="Edit"><i class="fa-solid fa-pen"></i></button>
                            <button class="action-icon delete" title="Delete"><i class="fa-regular fa-trash-can"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        attachRowEvents();
        if (typeof filterTable === 'function') {
            filterTable();
        }
    }

    loadBackendProducts();

    attachRowEvents();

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

    // Filters, Search, and Pagination
    const tableSearch = document.getElementById('tableSearch');
    const mainSearch = document.getElementById('mainSearch');
    const catFilter = document.getElementById('catFilter');
    const statFilter = document.getElementById('statFilter');
    const tableBody = document.getElementById('tableBody');

    let currentPage = 1;
    const itemsPerPage = 10;
    let filteredRows = [];

    const updatePaginationUI = () => {
        const totalItems = filteredRows.length;
        const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
        
        if(currentPage > totalPages) currentPage = totalPages;
        
        const startIdx = (currentPage - 1) * itemsPerPage;
        const endIdx = Math.min(startIdx + itemsPerPage, totalItems);
        
        const startEl = document.getElementById('startIdx');
        const endEl = document.getElementById('endIdx');
        const totalEl = document.getElementById('totalProducts');
        
        if(startEl) startEl.textContent = totalItems === 0 ? 0 : startIdx + 1;
        if(endEl) endEl.textContent = endIdx;
        if(totalEl) totalEl.textContent = totalItems;
        
        // Hide all rows
        const allRows = tableBody.querySelectorAll('tr');
        allRows.forEach(row => row.style.display = 'none');
        
        // Show only the current page rows
        for(let i = startIdx; i < endIdx; i++) {
            if(filteredRows[i]) filteredRows[i].style.display = '';
        }
        
        // Update pagination buttons
        const pageControls = document.querySelector('.pagination-controls');
        if (pageControls) {
            let controlsHTML = `<button class="page-btn" id="prevPage" ${currentPage === 1 ? 'disabled style="opacity:0.5"' : ''}><i class="fa-solid fa-chevron-left"></i></button>`;
            
            let startPage = Math.max(1, currentPage - 1);
            let endPage = Math.min(totalPages, currentPage + 1);
            
            if (currentPage === 1) endPage = Math.min(totalPages, 3);
            if (currentPage === totalPages) startPage = Math.max(1, totalPages - 2);
            
            if (startPage > 1) {
                controlsHTML += `<button class="page-btn" data-page="1">1</button>`;
                if (startPage > 2) controlsHTML += `<span class="page-dots">...</span>`;
            }
            
            for(let p = startPage; p <= endPage; p++) {
                controlsHTML += `<button class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`;
            }
            
            if (endPage < totalPages) {
                if (endPage < totalPages - 1) controlsHTML += `<span class="page-dots">...</span>`;
                controlsHTML += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
            }
            
            controlsHTML += `<button class="page-btn" id="nextPage" ${currentPage === totalPages ? 'disabled style="opacity:0.5"' : ''}><i class="fa-solid fa-chevron-right"></i></button>`;
            
            pageControls.innerHTML = controlsHTML;
            
            pageControls.querySelectorAll('.page-btn[data-page]').forEach(btn => {
                btn.onclick = () => {
                    currentPage = parseInt(btn.getAttribute('data-page'));
                    updatePaginationUI();
                };
            });
            const prevBtn = document.getElementById('prevPage');
            if (prevBtn) prevBtn.onclick = () => { if(currentPage > 1) { currentPage--; updatePaginationUI(); } };
            const nextBtn = document.getElementById('nextPage');
            if (nextBtn) nextBtn.onclick = () => { if(currentPage < totalPages) { currentPage++; updatePaginationUI(); } };
        }
    };

    const filterTable = () => {
        const tSearchVal = tableSearch ? tableSearch.value.toLowerCase().replace(/\s+/g, '') : '';
        const mSearchVal = mainSearch ? mainSearch.value.toLowerCase().replace(/\s+/g, '') : '';
        const searchTerm = tSearchVal || mSearchVal; 
        
        const catValue = catFilter ? catFilter.value : '';
        const statValue = statFilter ? statFilter.value : '';
        const rows = Array.from(tableBody.querySelectorAll('tr'));
        
        filteredRows = [];

        rows.forEach(row => {
            if (!row.cells || row.cells.length < 8) return;
            const nameRaw = row.cells[2].textContent;
            const skuRaw = row.cells[3].textContent;
            const catRaw = row.cells[4].textContent;
            const lifecycleRaw = (row.getAttribute('data-lifecycle') || 'Active').trim();
            const availRaw = (row.getAttribute('data-availability') || row.cells[7].textContent).trim();
            const statRaw = `${lifecycleRaw} ${availRaw}`;

            const name = nameRaw.toLowerCase().replace(/\s+/g, '');
            const sku = skuRaw.toLowerCase().replace(/\s+/g, '');
            const cat = catRaw.toLowerCase().replace(/\s+/g, '');
            const stat = statRaw.toLowerCase().replace(/\s+/g, '');

            const matchSearch = name.includes(searchTerm) || 
                                sku.includes(searchTerm) || 
                                stat.includes(searchTerm) || 
                                cat.includes(searchTerm);
                                
            const matchCat = catValue === '' || catRaw.trim().toLowerCase() === catValue.trim().toLowerCase();
            const statTarget = statValue.trim().toLowerCase();
            const matchStat = statTarget === '' ||
                              lifecycleRaw.toLowerCase() === statTarget ||
                              availRaw.toLowerCase() === statTarget;

            if (matchSearch && matchCat && matchStat) {
                filteredRows.push(row);
            }
        });
        
        currentPage = 1;
        updatePaginationUI();
    };

    if(tableSearch) tableSearch.addEventListener('input', filterTable);
    if(mainSearch) mainSearch.addEventListener('input', filterTable);
    if(catFilter) catFilter.addEventListener('change', filterTable);
    if(statFilter) statFilter.addEventListener('change', filterTable);

    // Check URL for category or search parameter
    const urlParams = new URLSearchParams(window.location.search);
    const urlCategory = urlParams.get('category');
    const urlSearch = urlParams.get('search');
    if (urlSearch && tableSearch) {
        tableSearch.value = urlSearch;
    }
    if(urlCategory && catFilter) {
        const options = Array.from(catFilter.options);
        const match = options.find(opt => opt.value.toLowerCase() === urlCategory.toLowerCase() || opt.text.toLowerCase() === urlCategory.toLowerCase());
        if(match) {
            catFilter.value = match.value;
        }
    }

    // Initial calculation on load
    setTimeout(filterTable, 100); // slight delay to ensure DOM is ready

    // Sorting
    const sortFilter = document.getElementById('sortFilter');
    if (sortFilter) {
        sortFilter.addEventListener('change', () => {
            const val = sortFilter.value;
            if (!val) return; 

            filteredRows.sort((a, b) => {
                const nameA = a.cells[2].textContent;
                const nameB = b.cells[2].textContent;
                
                if (val === 'az') {
                    return nameA.localeCompare(nameB);
                } else if (val === 'za') {
                    return nameB.localeCompare(nameA);
                } else if (val === 'price_asc') {
                    const pA = parseFloat(a.cells[5].textContent.replace(/[^\d.]/g, '')) || 0;
                    const pB = parseFloat(b.cells[5].textContent.replace(/[^\d.]/g, '')) || 0;
                    return pA - pB;
                } else if (val === 'price_desc') {
                    const pA = parseFloat(a.cells[5].textContent.replace(/[^\d.]/g, '')) || 0;
                    const pB = parseFloat(b.cells[5].textContent.replace(/[^\d.]/g, '')) || 0;
                    return pB - pA;
                } else if (val === 'qty_asc') {
                    const qA = parseInt(a.cells[6].textContent, 10) || 0;
                    const qB = parseInt(b.cells[6].textContent, 10) || 0;
                    return qA - qB;
                } else if (val === 'qty_desc') {
                    const qA = parseInt(a.cells[6].textContent, 10) || 0;
                    const qB = parseInt(b.cells[6].textContent, 10) || 0;
                    return qB - qA;
                }
            });

            // Re-append sorted rows to DOM so they are in right order visually when unhidden
            filteredRows.forEach(row => tableBody.appendChild(row));
            
            currentPage = 1;
            updatePaginationUI();
        });
    }

    // Select All Checkbox & Bulk Actions
    const selectAll = document.getElementById('selectAll');
    const bulkActions = document.getElementById('bulkActions');
    const selectedCount = document.getElementById('selectedCount');

    const updateBulkActions = () => {
        const checkboxes = document.querySelectorAll('.row-checkbox');
        const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
        
        selectedCount.textContent = checkedCount;
        
        if (checkedCount > 0) {
            bulkActions.classList.add('active');
        } else {
            bulkActions.classList.remove('active');
        }
        
        selectAll.checked = checkedCount > 0 && checkedCount === checkboxes.length;
    };

    selectAll.addEventListener('change', () => {
        const checkboxes = document.querySelectorAll('.row-checkbox');
        checkboxes.forEach(cb => cb.checked = selectAll.checked);
        updateBulkActions();
    });

    // Also need to expose updateBulkActions globally or attach it inside attachRowEvents
    window.updateBulkActions = updateBulkActions;

    // CSV Download (Respects active filters & optional selected checkboxes)
    const exportRowsToCsv = (rowsToExport) => {
        const headers = ['Product Name', 'SKU', 'Category', 'Price', 'Quantity', 'Lifecycle Status', 'Stock Availability'];
        const csvRows = (rowsToExport || [])
            .filter(r => r.cells && r.cells.length >= 8)
            .map(row => [
                row.cells[2].textContent.trim(),
                row.cells[3].textContent.trim(),
                row.cells[4].textContent.trim(),
                row.cells[5].textContent.trim(),
                row.cells[6].textContent.trim(),
                row.getAttribute('data-lifecycle') || 'Active',
                row.getAttribute('data-availability') || row.cells[7].textContent.trim()
            ]);

        if (window.QuantixCSV) {
            window.QuantixCSV.exportRows('products.csv', headers, csvRows);
        } else {
            if (csvRows.length === 0) { alert('No products match the current filters to export.'); return; }
            const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
            const csv = '\uFEFF' + [headers, ...csvRows].map(r => r.map(esc).join(',')).join('\r\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = 'products.csv';
            document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
        }
    };

    const downloadBtn = document.getElementById('downloadBtn');
    downloadBtn?.addEventListener('click', () => {
        const checkedRows = Array.from(tableBody.querySelectorAll('tr')).filter(r => r.querySelector('.row-checkbox:checked'));
        exportRowsToCsv(checkedRows.length > 0 ? checkedRows : filteredRows);
    });

    document.getElementById('bulkExportBtn')?.addEventListener('click', () => {
        const checkedRows = Array.from(tableBody.querySelectorAll('tr')).filter(r => r.querySelector('.row-checkbox:checked'));
        exportRowsToCsv(checkedRows);
    });
});

