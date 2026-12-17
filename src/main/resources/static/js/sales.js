document.addEventListener('DOMContentLoaded', () => {
    // Initialize icons
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // Modals & Panels Elements
    const saleModal = document.getElementById('saleModal');
    const deleteModal = document.getElementById('deleteModal');
    const viewPanel = document.getElementById('viewPanel');
    const panelOverlay = document.getElementById('panelOverlay');
    const modalTitle = document.getElementById('modalTitle');
    const saleForm = document.getElementById('saleForm');

    let currentRowToEdit = null;
    let currentRowToDelete = null;

    const closeAll = () => {
        saleModal?.classList.remove('active');
        deleteModal?.classList.remove('active');
        viewPanel?.classList.remove('active');
        panelOverlay?.classList.remove('active');
        currentRowToEdit = null;
        currentRowToDelete = null;
    };

    document.getElementById('closeModal')?.addEventListener('click', closeAll);
    document.getElementById('cancelModal')?.addEventListener('click', closeAll);
    document.getElementById('cancelDelete')?.addEventListener('click', closeAll);
    document.getElementById('closePanel')?.addEventListener('click', closeAll);
    panelOverlay?.addEventListener('click', closeAll);

    // Open Add Modal
    document.getElementById('newSaleBtn')?.addEventListener('click', () => {
        modalTitle.textContent = 'New Sale';
        saleForm?.reset();
        currentRowToEdit = null;

        // Auto-generate invoice ID
        const rows = document.querySelectorAll('#salesTableBody tr[data-id]');
        const nextNum = rows.length + 1;
        const autoId = 'INV-2026-' + String(nextNum).padStart(3, '0');
        const sInvoiceId = document.getElementById('sInvoiceId');
        if (sInvoiceId) sInvoiceId.value = autoId;

        // Default to today's date
        const sDate = document.getElementById('sDate');
        if (sDate) {
            const today = new Date().toISOString().split('T')[0];
            sDate.value = today;
        }

        saleModal?.classList.add('active');
    });

    // Helper: format date YYYY-MM-DD -> Oct 24, 2023
    const formatDateDisplay = (dateStr) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${months[d.getMonth()]} ${String(d.getDate()).padStart(2, '0')}, ${d.getFullYear()}`;
    };

    // Helper: format currency
    const formatCurrency = (val) => {
        if (!val) return '₹0.00';
        let clean = String(val).replace(/[^0-9.]/g, '');
        let num = parseFloat(clean);
        if (isNaN(num)) return '₹0.00';
        return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    // Helper: status badges
    const getPaymentBadge = (status) => {
        if (status === 'Paid') return '<span class="status-badge status-completed">Paid</span>';
        if (status === 'Pending') return '<span class="status-badge status-pending">Pending</span>';
        return '<span class="status-badge status-cancelled">Failed</span>';
    };

    const getOrderBadge = (status) => {
        if (status === 'Completed') return '<span class="status-badge status-completed">Completed</span>';
        if (status === 'Processing') return '<span class="status-badge status-processing">Processing</span>';
        return '<span class="status-badge status-cancelled">Cancelled</span>';
    };

    // Save Logic (Add / Edit)
    saleForm?.addEventListener('submit', async (e) => {
        e.preventDefault();

        const invoiceId = document.getElementById('sInvoiceId')?.value.trim();
        const rawDate = document.getElementById('sDate')?.value;
        const customer = document.getElementById('sCustomer')?.value.trim();
        const channel = document.getElementById('sChannel')?.value;
        let itemsRaw = document.getElementById('sItems')?.value.trim() || '1';
        const parsedQty = parseInt(itemsRaw.replace(/[^0-9]/g, '')) || 1;
        const productNameGuess = itemsRaw.replace(/\d+\s*(units?)?/gi, '').trim();
        const rawAmountStr = document.getElementById('sAmount')?.value || '0';
        const numericAmount = parseFloat(String(rawAmountStr).replace(/[^0-9.]/g, '')) || 0;
        const payment = document.getElementById('sPayment')?.value;

        try {
            const isEdit = !!(currentRowToEdit && currentRowToEdit.dataset && currentRowToEdit.dataset.id);
            const url = isEdit ? `/api/sales/${currentRowToEdit.dataset.id}` : '/api/sales';
            const res = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    invoiceNumber: invoiceId,
                    customerName: customer,
                    saleDate: rawDate || new Date().toISOString().split('T')[0],
                    salesChannel: channel,
                    productName: productNameGuess || null,
                    totalAmount: numericAmount,
                    paymentStatus: payment,
                    quantity: parsedQty
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                alert(err.message || `Error ${isEdit ? 'updating' : 'saving'} sale (Demo is read-only or insufficient stock)`);
                return;
            }
            await loadBackendSales();
            closeAll();
        } catch (e) {
            console.error('Error saving sale', e);
        }
    });

    // Delete Confirmation
    document.getElementById('confirmDelete')?.addEventListener('click', async () => {
        if (currentRowToDelete && currentRowToDelete.dataset.id) {
            try {
                const res = await fetch(`/api/sales/${currentRowToDelete.dataset.id}`, { method: 'DELETE' });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    alert(err.message || 'Error deleting sale (Demo is read-only)');
                    return;
                }
                await loadBackendSales();
            } catch (e) {
                console.error('Error deleting sale', e);
            }
        }
        closeAll();
    });

    // Attach Row Action Events (View, Edit, Delete)
    const attachRowEvents = () => {
        // Delete button
        document.querySelectorAll('.action-icon.delete').forEach(btn => {
            btn.onclick = function (e) {
                e.stopPropagation();
                currentRowToDelete = this.closest('tr');
                deleteModal?.classList.add('active');
            };
        });

        // Edit button
        document.querySelectorAll('.action-icon.edit').forEach(btn => {
            btn.onclick = function (e) {
                e.stopPropagation();
                currentRowToEdit = this.closest('tr');
                if (!currentRowToEdit) return;

                modalTitle.textContent = 'Edit Sale';
                const cells = currentRowToEdit.querySelectorAll('td');

                const invoiceId = cells[0].querySelector('span')?.textContent.trim() || cells[0].textContent.trim();
                const dateText = cells[1].textContent.trim();
                const customer = cells[2].textContent.trim();
                const channel = cells[3].textContent.trim();
                const items = cells[4].textContent.trim();
                const amount = cells[5].textContent.trim().replace(/[^\d.]/g, '');
                const payment = cells[6].textContent.trim();
                const status = cells[7].textContent.trim();

                const sInvoiceId = document.getElementById('sInvoiceId');
                const sDate = document.getElementById('sDate');
                const sCustomer = document.getElementById('sCustomer');
                const sChannel = document.getElementById('sChannel');
                const sItems = document.getElementById('sItems');
                const sAmount = document.getElementById('sAmount');
                const sPayment = document.getElementById('sPayment');
                const sStatus = document.getElementById('sStatus');

                if (sInvoiceId) sInvoiceId.value = invoiceId;
                if (sCustomer) sCustomer.value = customer;
                if (sChannel) sChannel.value = channel;
                if (sItems) sItems.value = items;
                if (sAmount) sAmount.value = amount;
                if (sPayment) sPayment.value = payment;
                if (sStatus) sStatus.value = status;

                // Parse date for date input
                if (sDate) {
                    const parsed = new Date(dateText);
                    if (!isNaN(parsed.getTime())) {
                        sDate.value = parsed.toISOString().split('T')[0];
                    }
                }

                saleModal?.classList.add('active');
            };
        });

        // View button & Invoice link
        document.querySelectorAll('.action-icon.view, .sale-id-link').forEach(btn => {
            btn.onclick = function (e) {
                e.stopPropagation();
                const tr = this.closest('tr');
                if (!tr) return;
                const cells = tr.querySelectorAll('td');

                const invoiceId = cells[0].querySelector('span')?.textContent.trim() || cells[0].textContent.trim();
                const date = cells[1].textContent.trim();
                const customer = cells[2].textContent.trim();
                const channel = cells[3].textContent.trim();
                const items = cells[4].textContent.trim();
                const amount = cells[5].textContent.trim();
                const paymentHtml = cells[6].innerHTML;
                const statusHtml = cells[7].innerHTML;

                const panelBody = document.getElementById('panelBody');
                if (panelBody) {
                    panelBody.innerHTML = `
                        <div style="text-align:center; margin-bottom: 24px;">
                            <div style="width:70px; height:70px; border-radius:18px; background:#eef2ff; color:#6366f1; display:flex; align-items:center; justify-content:center; font-size:28px; margin:0 auto 16px;">
                                <i class="fa-solid fa-file-invoice"></i>
                            </div>
                            <h2 style="font-size:20px; font-weight:700; color:#0f172a; margin-bottom:4px;">${invoiceId}</h2>
                            <p style="color:#64748b; font-size:13px; margin:0;">${date} • ${customer}</p>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:16px; margin-bottom:24px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:10px;">
                                <span style="color:#64748b; font-size:13px;">Customer</span>
                                <span style="font-weight:600; font-size:13px; color:#0f172a;">${customer}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:10px;">
                                <span style="color:#64748b; font-size:13px;">Sales Channel</span>
                                <span style="font-weight:500; font-size:13px; color:#6366f1;">${channel}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:10px;">
                                <span style="color:#64748b; font-size:13px;">Total Items</span>
                                <span style="font-weight:600; font-size:13px; color:#0f172a;">${items}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:10px;">
                                <span style="color:#64748b; font-size:13px;">Total Amount</span>
                                <span style="font-weight:700; font-size:15px; color:#16a34a;">${amount}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:10px;">
                                <span style="color:#64748b; font-size:13px;">Payment Status</span>
                                <div>${paymentHtml}</div>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:10px;">
                                <span style="color:#64748b; font-size:13px;">Order Status</span>
                                <div>${statusHtml}</div>
                            </div>
                        </div>

                        <div>
                            <h3 style="font-size:14px; font-weight:600; color:#0f172a; margin-bottom:12px;">Order Items Breakdown</h3>
                            <div style="overflow-x:auto;">
                                <table style="width:100%; border-collapse:collapse; font-size:12px; text-align:left;">
                                    <thead>
                                        <tr style="border-bottom:1px solid #e2e8f0; color:#64748b;">
                                            <th style="padding:8px 4px;">Item</th>
                                            <th style="padding:8px 4px; text-align:center;">Qty</th>
                                            <th style="padding:8px 4px; text-align:right;">Subtotal</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr style="border-bottom:1px solid #f1f5f9;">
                                            <td style="padding:10px 4px; font-weight:500; color:#0f172a;">${tr.dataset.product || 'Sale Item'}</td>
                                            <td style="padding:10px 4px; text-align:center;">${items}</td>
                                            <td style="padding:10px 4px; text-align:right; font-weight:600; color:#0f172a;">${amount}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div style="margin-top:24px; display:flex; gap:10px;">
                            <button onclick="window.print()" style="flex:1; height:38px; border:1px solid #e2e8f0; background:#fff; border-radius:8px; font-weight:600; font-size:12px; color:#475569; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                                <i class="fa-solid fa-print"></i> Print Invoice
                            </button>
                        </div>
                    `;
                }

                viewPanel?.classList.add('active');
                panelOverlay?.classList.add('active');
            };
        });
    };

    // Pagination & Filtering Logic
    let currentPage = 1;
    const itemsPerPage = 5;
    let filteredRows = [];

    const updatePaginationUI = () => {
        const tbody = document.getElementById('salesTableBody');
        if (!tbody) return;

        const totalItems = filteredRows.length;
        const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;

        if (currentPage > totalPages) currentPage = totalPages;
        if (currentPage < 1) currentPage = 1;

        const startIdx = (currentPage - 1) * itemsPerPage;
        const endIdx = Math.min(startIdx + itemsPerPage, totalItems);

        tbody.querySelectorAll('tr').forEach(row => (row.style.display = 'none'));

        for (let i = startIdx; i < endIdx; i++) {
            if (filteredRows[i]) filteredRows[i].style.display = '';
        }

        const info = document.getElementById('paginationInfo');
        if (info) {
            info.textContent = totalItems > 0 
                ? `Showing ${startIdx + 1} to ${endIdx} of ${totalItems} entries`
                : 'Showing 0 to 0 of 0 entries';
        }

        const pageControls = document.getElementById('paginationControls');
        if (pageControls) {
            let html = `
                <button id="prevPage" class="page-btn" style="opacity:${currentPage === 1 ? '0.5' : '1'}; cursor:${currentPage === 1 ? 'not-allowed' : 'pointer'};" ${currentPage === 1 ? 'disabled' : ''}>
                    <i class="fa-solid fa-chevron-left" style="font-size:11px;"></i>
                </button>
            `;

            for (let p = 1; p <= totalPages; p++) {
                html += `<button class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`;
            }

            html += `
                <button id="nextPage" class="page-btn" style="opacity:${currentPage === totalPages ? '0.5' : '1'}; cursor:${currentPage === totalPages ? 'not-allowed' : 'pointer'};" ${currentPage === totalPages ? 'disabled' : ''}>
                    <i class="fa-solid fa-chevron-right" style="font-size:11px;"></i>
                </button>
            `;

            pageControls.innerHTML = html;

            pageControls.querySelectorAll('.page-btn[data-page]').forEach(btn => {
                btn.onclick = () => {
                    currentPage = parseInt(btn.getAttribute('data-page'));
                    updatePaginationUI();
                };
            });

            document.getElementById('prevPage')?.addEventListener('click', () => {
                if (currentPage > 1) {
                    currentPage--;
                    updatePaginationUI();
                }
            });

            document.getElementById('nextPage')?.addEventListener('click', () => {
                if (currentPage < totalPages) {
                    currentPage++;
                    updatePaginationUI();
                }
            });
        }
    };

    // Table Filtering Logic
    const mainSearch = document.getElementById('mainSearch');
    const tableSearch = document.getElementById('tableSearch');
    const paymentStatusFilter = document.getElementById('paymentStatusFilter');
    const channelFilter = document.getElementById('channelFilter');
    const dateFrom = document.getElementById('dateFrom');
    const dateTo = document.getElementById('dateTo');

    const filterTable = () => {
        const searchVal = (mainSearch?.value || tableSearch?.value || '').toLowerCase().trim();
        const payVal = paymentStatusFilter?.value || 'All Status';
        const chanVal = channelFilter?.value || 'All Channels';

        const parseLocalDateInput = (val, endOfDay = false) => {
            if (!val) return null;
            const parts = val.split('-').map(Number);
            if (parts.length !== 3 || parts.some(isNaN)) return new Date(val);
            return endOfDay
                ? new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999)
                : new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
        };
        const dFrom = parseLocalDateInput(dateFrom?.value, false);
        const dTo = parseLocalDateInput(dateTo?.value, true);

        filteredRows = [];
        const rows = document.querySelectorAll('#salesTableBody tr[data-id]');

        rows.forEach(row => {
            const invoice = row.cells[0]?.textContent.toLowerCase() || '';
            const dateStr = row.cells[1]?.textContent.trim() || '';
            const customer = row.cells[2]?.textContent.toLowerCase() || '';
            const channel = row.cells[3]?.textContent.trim() || '';
            const payment = row.cells[6]?.textContent.trim() || '';
            const status = row.cells[7]?.textContent.trim() || '';

            const matchesSearch = searchVal === '' || invoice.includes(searchVal) || customer.includes(searchVal) || channel.toLowerCase().includes(searchVal);
            const matchesPayment = payVal === 'All Status' || payment.toLowerCase() === payVal.toLowerCase();
            const matchesChannel = chanVal === 'All Channels' || channel.toLowerCase() === chanVal.toLowerCase();

            let matchesDate = true;
            if (dFrom || dTo) {
                const rowDate = new Date(dateStr);
                if (!isNaN(rowDate.getTime())) {
                    if (dFrom && rowDate < dFrom) matchesDate = false;
                    if (dTo && rowDate > dTo) matchesDate = false;
                }
            }

            if (matchesSearch && matchesPayment && matchesChannel && matchesDate) {
                filteredRows.push(row);
            }
        });

        currentPage = 1;
        updatePaginationUI();
    };

    // Sync searches
    mainSearch?.addEventListener('input', () => {
        if (tableSearch) tableSearch.value = mainSearch.value;
        filterTable();
    });

    tableSearch?.addEventListener('input', () => {
        if (mainSearch) mainSearch.value = tableSearch.value;
        filterTable();
    });

    paymentStatusFilter?.addEventListener('change', filterTable);
    channelFilter?.addEventListener('change', filterTable);
    dateFrom?.addEventListener('change', filterTable);
    dateTo?.addEventListener('change', filterTable);

    // Clear filters
    document.getElementById('clearFiltersBtn')?.addEventListener('click', () => {
        if (mainSearch) mainSearch.value = '';
        if (tableSearch) tableSearch.value = '';
        if (paymentStatusFilter) paymentStatusFilter.selectedIndex = 0;
        if (channelFilter) channelFilter.selectedIndex = 0;
        if (dateFrom) dateFrom.value = '';
        if (dateTo) dateTo.value = '';
        filterTable();
    });

    // Header filter button scroll animation (matches suppliers page exactly)
    document.getElementById('headerFilterBtn')?.addEventListener('click', () => {
        const filtersSection = document.querySelector('.po-filters');
        if (filtersSection) {
            filtersSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
            filtersSection.style.transition = 'all 0.3s ease';
            filtersSection.style.transform = 'scale(1.02)';
            filtersSection.style.boxShadow = '0 0 15px rgba(99, 102, 241, 0.3)';
            setTimeout(() => {
                filtersSection.style.transform = 'scale(1)';
                filtersSection.style.boxShadow = '0 2px 8px rgba(0,0,0,0.02)';
            }, 600);
            const input = filtersSection.querySelector('input');
            if (input) input.focus();
        }
    });

    // CSV Download
    document.getElementById('downloadBtn')?.addEventListener('click', () => {
        const headers = ['Invoice ID', 'Date', 'Customer', 'Channel', 'Items', 'Total Amount', 'Payment', 'Status'];
        const exportRows = (filteredRows || [])
            .filter(row => row && row.cells && row.cells.length >= 8)
            .map(row => [
                row.cells[0]?.textContent.trim() || '',
                row.cells[1]?.textContent.trim() || '',
                row.cells[2]?.textContent.trim() || '',
                row.cells[3]?.textContent.trim() || '',
                row.cells[4]?.textContent.trim() || '',
                (row.cells[5]?.textContent.trim() || '').replace(/,/g, ''),
                row.cells[6]?.textContent.trim() || '',
                row.cells[7]?.textContent.trim() || ''
            ]);
        if (window.QuantixCSV) {
            window.QuantixCSV.exportRows('sales.csv', headers, exportRows, { emptyMessage: 'No sales transactions available to export.' });
        }
    });

    // Dynamic stats update based on table
    const updateStats = () => {
        const rows = document.querySelectorAll('#salesTableBody tr[data-id]');
        let totalSales = 0;
        let returnsCount = 0;

        rows.forEach(row => {
            const amountText = row.cells[5]?.textContent.trim().replace(/[^\d.]/g, '') || '0';
            const status = row.cells[7]?.textContent.trim();
            const val = parseFloat(amountText);
            if (!isNaN(val)) totalSales += val;
            if (status === 'Cancelled' || status === 'Failed') returnsCount++;
        });

        const statTotalSales = document.getElementById('statTotalSales');
        const statTotalOrders = document.getElementById('statTotalOrders');
        const statAvg = document.getElementById('statAvgOrderValue');
        const statRet = document.getElementById('statReturns');
        const statProfit = document.getElementById('statNetProfit');

        if (statTotalSales) statTotalSales.innerHTML = '&#8377;' + totalSales.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (statTotalOrders) statTotalOrders.textContent = rows.length.toLocaleString('en-IN');
        if (statAvg) statAvg.innerHTML = '&#8377;' + (rows.length > 0 ? (totalSales / rows.length) : 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (statRet) statRet.textContent = String(returnsCount);
        if (statProfit) statProfit.innerHTML = '&#8377;' + (totalSales * 0.25).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    async function loadBackendSales() {
        const tbody = document.getElementById('salesTableBody');
        if (!tbody) return;
        let list = [];
        try {
            const res = await fetch('/api/sales');
            if (res.ok) {
                list = await res.json();
            }
        } catch (e) {
            console.error('Failed to load sales', e);
        }

        if (list.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 48px 20px; color: #64748B; font-size: 13.5px;">
                        <i class="fa-solid fa-receipt" style="font-size: 32px; color: #CBD5E1; margin-bottom: 10px; display: block;"></i>
                        No sales transactions recorded yet.<br>
                        Click <strong>New Sale</strong> to record your first sale.
                    </td>
                </tr>
            `;
            filteredRows = [];
            updatePaginationUI();
            updateStats();
            return;
        }

        let html = '';
        list.forEach(s => {
            const displayDate = formatDateDisplay(s.saleDate) || s.saleDate || '-';
            const qtyText = (s.quantity != null ? s.quantity : 1) + ' units' + (s.productName ? ` (${s.productName})` : '');
            const amount = formatCurrency(s.totalAmount || 0);
            const payment = s.paymentStatus || 'Paid';
            const orderStatus = payment === 'Paid' ? 'Completed' : (payment === 'Pending' ? 'Processing' : 'Cancelled');

            html += `
                <tr data-id="${s.id}" data-product="${s.productName || 'Sale Item'}">
                    <td style="padding:16px; border-bottom:1px solid #f8fafc; font-size:13px; font-weight:600; color:#6366f1;">
                        <span class="sale-id-link" style="cursor:pointer; color:#6366f1;" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">${s.invoiceNumber || '-'}</span>
                    </td>
                    <td style="padding:16px; border-bottom:1px solid #f8fafc; font-size:13px; color:#475569;">${displayDate}</td>
                    <td style="padding:16px; border-bottom:1px solid #f8fafc; font-size:13px; color:#0f172a; font-weight:500;">${s.customerName || '-'}</td>
                    <td style="padding:16px; border-bottom:1px solid #f8fafc; font-size:13px; color:#475569;">${s.salesChannel || 'Retail'}</td>
                    <td style="padding:16px; border-bottom:1px solid #f8fafc; font-size:13px; color:#475569;">${qtyText}</td>
                    <td style="padding:16px; border-bottom:1px solid #f8fafc; font-size:13px; font-weight:600; color:#0f172a;">${amount}</td>
                    <td style="padding:16px; border-bottom:1px solid #f8fafc;">${getPaymentBadge(payment)}</td>
                    <td style="padding:16px; border-bottom:1px solid #f8fafc;">${getOrderBadge(orderStatus)}</td>
                    <td style="padding:16px; border-bottom:1px solid #f8fafc; text-align:right;">
                        <div class="table-actions">
                            <button class="action-icon view" title="View"><i class="fa-regular fa-eye"></i></button>
                            <button class="action-icon edit" title="Edit"><i class="fa-regular fa-pen-to-square"></i></button>
                            <button class="action-icon delete" title="Delete"><i class="fa-regular fa-trash-can"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
        attachRowEvents();
        filterTable();
        updateStats();
    }

    // Initial setup
    loadBackendSales();
});
