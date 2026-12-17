document.addEventListener('DOMContentLoaded', () => {
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    let categoriesData = [];
    let filteredData = [];
    let deleteId = null;
    let editId = null;

    let currentPage = 1;
    const itemsPerPage = 8;

    async function loadBackendCategories() {
        try {
            const [catRes, prodRes] = await Promise.all([
                fetch('/api/categories'),
                fetch('/api/products')
            ]);
            let prods = [];
            if (prodRes.ok) prods = await prodRes.json();
            if (catRes.ok) {
                const cats = await catRes.json();
                categoriesData = cats.map(c => {
                    const catProds = prods.filter(p => p.category && p.category.toLowerCase() === c.name.toLowerCase());
                    const totalItems = catProds.reduce((sum, p) => sum + (parseInt(p.quantity, 10) || 0), 0);
                    return {
                        id: c.id,
                        name: c.name,
                        products: catProds.length,
                        items: totalItems,
                        status: c.status || 'Active',
                        icon: c.icon || 'folder',
                        color: c.color || '#5B5FF8',
                        bg: c.bg || '#EEF2FF'
                    };
                });
            }
        } catch (e) {
            console.error('Failed to load categories', e);
        }
        updateStats();
        applyFilters();
        renderTopCategories();
        updateChart();
    }

    function updateStats() {
        const total = categoriesData.length;
        const active = categoriesData.filter(c => c.status === 'Active').length;
        const inactive = categoriesData.filter(c => c.status === 'Inactive').length;
        const low = categoriesData.filter(c => c.items < 125).length;

        const elTotal = document.getElementById('statTotal');
        if (elTotal) elTotal.innerText = total;
        const elActive = document.getElementById('statActive');
        if (elActive) elActive.innerText = active;
        const elInactive = document.getElementById('statInactive');
        if (elInactive) elInactive.innerText = inactive;
        const elLow = document.getElementById('statLow');
        if (elLow) elLow.innerText = low;
    }

    function renderPagination() {
        const paginationContainer = document.querySelector('.cat-pagination');
        if (!paginationContainer) return;

        const totalPages = Math.ceil(filteredData.length / itemsPerPage) || 1;
        if (currentPage > totalPages) currentPage = totalPages;
        if (currentPage < 1) currentPage = 1;

        let html = `<button class="cat-page-btn" onclick="goToPage(${currentPage - 1})"><i data-lucide="chevron-left" style="width:16px"></i></button>`;

        for (let i = 1; i <= totalPages; i++) {
            if (i <= 3 || i === totalPages || Math.abs(currentPage - i) <= 1) {
                html += `<button class="cat-page-btn ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
            } else if (i === 4 && totalPages > 4 && currentPage < totalPages - 2) {
                html += `<button class="cat-page-btn">...</button>`;
            }
        }

        html += `<button class="cat-page-btn" onclick="goToPage(${currentPage + 1})"><i data-lucide="chevron-right" style="width:16px"></i></button>`;
        paginationContainer.innerHTML = html;
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    window.goToPage = function (page) {
        const totalPages = Math.ceil(filteredData.length / itemsPerPage) || 1;
        if (page >= 1 && page <= totalPages) {
            currentPage = page;
            renderTable();
        }
    };

    function renderTable() {
        const tbody = document.getElementById('catTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (filteredData.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 48px 20px; color: #64748B; font-size: 13.5px;">
                        <i data-lucide="folder-open" style="width: 32px; height: 32px; color: #CBD5E1; margin: 0 auto 10px; display: block;"></i>
                        No categories found in your workspace.<br>
                        Click <strong>Add Category</strong> to organize your inventory.
                    </td>
                </tr>
            `;
            if (typeof lucide !== 'undefined') lucide.createIcons();
            renderPagination();
            return;
        }

        const startIdx = (currentPage - 1) * itemsPerPage;
        const paginatedData = filteredData.slice(startIdx, startIdx + itemsPerPage);

        paginatedData.forEach(cat => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><input type="checkbox" class="cat-checkbox" onchange="updateBulkActions()"></td>
                <td>
                    <div class="cat-name-cell">
                        <div class="cat-icon-box" style="background: ${cat.bg}; color: ${cat.color};">
                            <i data-lucide="${cat.icon}"></i>
                        </div>
                        <span>${cat.name}</span>
                    </div>
                </td>
                <td>${cat.products}</td>
                <td>${cat.items}</td>
                <td><span class="cat-status ${cat.status.toLowerCase()}">${cat.status}</span></td>
                <td>
                    <div class="cat-actions-cell">
                        <button class="cat-action-btn edit" onclick="openEditModal(${cat.id})"><i data-lucide="edit-2" style="width:14px"></i></button>
                        <button class="cat-action-btn delete" onclick="openDeleteModal(${cat.id})"><i data-lucide="trash-2" style="width:14px"></i></button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
        if (typeof lucide !== 'undefined') lucide.createIcons();
        renderPagination();
    }

    function renderTopCategories() {
        const topList = document.getElementById('topCatList');
        if (!topList) return;
        const top5 = [...categoriesData].sort((a, b) => b.products - a.products).slice(0, 5);
        topList.innerHTML = '';
        if (top5.length === 0) {
            topList.innerHTML = '<div style="padding: 20px; text-align: center; color: #64748B; font-size: 13px;">No categories added yet.</div>';
            return;
        }
        top5.forEach(cat => {
            const div = document.createElement('div');
            div.className = 'cat-top-item';
            div.innerHTML = `
                <div class="cat-top-item-left">
                    <div class="cat-top-icon" style="background: ${cat.bg}; color: ${cat.color};">
                        <i data-lucide="${cat.icon}"></i>
                    </div>
                    <div class="cat-top-info">
                        <h4>${cat.name}</h4>
                        <p>${cat.products} products</p>
                    </div>
                </div>
                <div class="cat-top-item-right" style="cursor: pointer;" onclick="viewCategoryProducts('${cat.name}')">
                    <i data-lucide="chevron-right"></i>
                </div>
            `;
            topList.appendChild(div);
        });
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    let catChartInstance = null;
    function updateChart() {
        const canvas = document.getElementById('categoryChart');
        if (!canvas || typeof Chart === 'undefined') return;
        const ctx = canvas.getContext('2d');
        if (catChartInstance) {
            catChartInstance.destroy();
        }

        const labels = categoriesData.map(c => c.name);
        const data = categoriesData.map(c => c.products);
        const colors = categoriesData.map(c => c.color || '#CBD5E1');

        catChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderWidth: 2,
                    hoverOffset: 4
                }]
            },
            options: {
                cutout: '75%',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                }
            },
            plugins: [{
                id: 'centerText',
                beforeDraw: function (chart) {
                    const width = chart.width, height = chart.height, c = chart.ctx;
                    c.restore();
                    c.font = '600 22px Poppins';
                    c.textBaseline = 'middle';
                    c.fillStyle = '#0F172A';
                    const text = categoriesData.length.toString();
                    const textX = Math.round((width - c.measureText(text).width) / 2);
                    c.fillText(text, textX, height / 2 - 8);

                    c.font = '400 12px Poppins';
                    c.fillStyle = '#64748B';
                    const text2 = 'Total';
                    const text2X = Math.round((width - c.measureText(text2).width) / 2);
                    c.fillText(text2, text2X, height / 2 + 12);
                    c.save();
                }
            }]
        });
    }

    const tableSearch = document.getElementById('tableSearch');
    const mainSearch = document.getElementById('mainSearch');
    const statusFilter = document.getElementById('statusFilter');
    const sortFilter = document.getElementById('sortFilter');

    if (tableSearch) tableSearch.addEventListener('input', applyFilters);
    if (mainSearch) mainSearch.addEventListener('input', applyFilters);
    if (statusFilter) statusFilter.addEventListener('change', applyFilters);
    if (sortFilter) sortFilter.addEventListener('change', applyFilters);

    function applyFilters() {
        const q = tableSearch ? tableSearch.value.toLowerCase() : '';
        const mq = mainSearch ? mainSearch.value.toLowerCase() : '';
        const query = q || mq;
        const status = statusFilter ? statusFilter.value : 'all';
        const sort = sortFilter ? sortFilter.value : 'asc';

        filteredData = categoriesData.filter(c => {
            const matchName = c.name.toLowerCase().includes(query);
            const matchStatus = status === 'all' || c.status === status;
            return matchName && matchStatus;
        });

        if (sort === 'asc') {
            filteredData.sort((a, b) => a.name.localeCompare(b.name));
        } else if (sort === 'desc') {
            filteredData.sort((a, b) => b.name.localeCompare(a.name));
        } else if (sort === 'most_products') {
            filteredData.sort((a, b) => b.products - a.products);
        } else if (sort === 'least_products') {
            filteredData.sort((a, b) => a.products - b.products);
        }

        currentPage = 1;
        renderTable();
    }

    const selectAllEl = document.getElementById('selectAll');
    if (selectAllEl) {
        selectAllEl.addEventListener('change', (e) => {
            const checkboxes = document.querySelectorAll('.cat-checkbox:not(#selectAll)');
            checkboxes.forEach(cb => cb.checked = e.target.checked);
            window.updateBulkActions();
        });
    }

    window.updateBulkActions = function () {
        const checkboxes = document.querySelectorAll('.cat-checkbox:not(#selectAll)');
        const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
        const selectAll = document.getElementById('selectAll');
        const bulkActions = document.getElementById('bulkActions');
        const selectedCount = document.getElementById('selectedCount');

        if (selectedCount) selectedCount.textContent = checkedCount;
        if (bulkActions) {
            bulkActions.classList.toggle('active', checkedCount > 0);
        }
        if (selectAll) {
            selectAll.checked = checkedCount > 0 && checkedCount === checkboxes.length;
        }
    };

    window.openAddModal = function () {
        editId = null;
        document.getElementById('modalTitle').innerText = 'Add Category';
        document.getElementById('categoryForm').reset();
        document.getElementById('addCategoryModal').style.display = 'flex';
    };

    window.openEditModal = function (id) {
        editId = id;
        document.getElementById('modalTitle').innerText = 'Edit Category';
        const cat = categoriesData.find(c => c.id === id);
        if (cat) {
            document.getElementById('catName').value = cat.name;
            document.getElementById('catStatus').value = cat.status;
        }
        document.getElementById('addCategoryModal').style.display = 'flex';
    };

    window.openDeleteModal = function (id) {
        deleteId = id;
        document.getElementById('deleteModal').style.display = 'flex';
    };

    window.closeModal = function (id) {
        document.getElementById(id).style.display = 'none';
    };

    window.viewCategoryProducts = async function (name) {
        document.getElementById('viewProductsModalTitle').innerText = name + ' Products';
        const list = document.getElementById('viewProductsList');
        list.innerHTML = '';

        let products = [];
        try {
            const res = await fetch('/api/products');
            if (res.ok) {
                const all = await res.json();
                products = all.filter(p => p.category && p.category.toLowerCase() === name.toLowerCase());
            }
        } catch (e) {}

        if (products.length === 0) {
            list.innerHTML = '<div style="padding: 24px; text-align: center; color: #64748B; font-size: 13px;">No products assigned to this category yet.</div>';
        } else {
            products.forEach(p => {
                const item = document.createElement('div');
                item.style.display = 'flex';
                item.style.alignItems = 'center';
                item.style.padding = '16px 24px';
                item.style.borderBottom = '1px solid #E2E8F0';
                item.style.gap = '16px';

                item.innerHTML = `
                    <div style="width: 40px; height: 40px; border-radius: 8px; background: #F8FAFC; display: flex; align-items: center; justify-content: center; color: #64748B;">
                        <i data-lucide="box" style="width: 20px; height: 20px;"></i>
                    </div>
                    <div style="flex: 1;">
                        <h4 style="font-size: 14px; color: #0F172A; font-weight: 500; margin-bottom: 4px;">${p.name}</h4>
                        <p style="font-size: 12px; color: #64748B;">SKU: ${p.sku || '-'}</p>
                    </div>
                    <div style="font-weight: 600; color: #0F172A;">
                        ₹${Number(p.sellPrice || 0).toLocaleString()}
                    </div>
                `;
                list.appendChild(item);
            });
        }

        document.getElementById('viewProductsModal').style.display = 'flex';
        if (typeof lucide !== 'undefined') lucide.createIcons();
    };

    window.saveCategory = async function () {
        const name = document.getElementById('catName').value;
        const status = document.getElementById('catStatus').value;
        if (!name) return;

        try {
            if (editId) {
                const res = await fetch(`/api/categories/${editId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, status })
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    alert(err.message || 'Error updating category (Demo is read-only)');
                    return;
                }
            } else {
                const res = await fetch('/api/categories', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, status, icon: 'folder', color: '#5B5FF8', bg: '#EEF2FF' })
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    alert(err.message || 'Error creating category (Demo is read-only)');
                    return;
                }
            }
            await loadBackendCategories();
            window.closeModal('addCategoryModal');
        } catch (e) {
            console.error('Error saving category', e);
        }
    };

    window.confirmDelete = async function () {
        if (deleteId) {
            try {
                const res = await fetch(`/api/categories/${deleteId}`, { method: 'DELETE' });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    alert(err.message || 'Error deleting category (Demo is read-only)');
                    return;
                }
                await loadBackendCategories();
            } catch (e) {
                console.error('Error deleting category', e);
            }
        }
        window.closeModal('deleteModal');
    };

    loadBackendCategories();

    const headerFilterBtn = document.getElementById('headerFilterBtn');
    if (headerFilterBtn) {
        headerFilterBtn.addEventListener('click', () => {
            const filtersSection = document.querySelector('.cat-table-header');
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

    const downloadBtn = document.getElementById('downloadBtn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            const sourceList = (filteredData && filteredData.length > 0) ? filteredData : [];
            const headers = ['Category Name', 'Products', 'Total Items', 'Status'];
            const rows = sourceList.map(c => [c.name, c.products || 0, c.items || 0, c.status || 'Active']);
            if (window.QuantixCSV) {
                window.QuantixCSV.exportRows('categories.csv', headers, rows);
            }
        });
    }
});
