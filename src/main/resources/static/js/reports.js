/**
 * Quantix Reports Page Engine
 * Comprehensive Implementation for Interactive Reports, High-Precision Charts & Backend Synchronization
 */

// Global Chart References & Cached Gradients
let salesProfitChart = null;
let categoryDonutChart = null;
let blueGradient = null;
let greenGradient = null;

// Current Active State
let currentTab = 'overview';
let currentChannel = 'all';
let currentStartDate = '';
let currentEndDate = '';

// Initialize on DOM ready or immediately if already loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReportsEngine);
} else {
    initReportsEngine();
}

function initReportsEngine() {
    // 1. Initialize Icons
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // 2. Setup Dropdowns & Modals
    setupDropdownHandlers();

    // 3. Initialize Visual Charts
    initSalesProfitTrendChart();
    initRevenueByCategoryChart();

    // 4. Tab Navigation
    setupTabNavigation();

    // 5. Date Range Presets & Custom Picker
    setupDateRangePicker();

    // 6. Search Filter
    setupSearchFilter();

    // 7. Channel Filters
    setupChannelFilters();

    // 8. Export Functionality
    setupExportHandlers();

    // 9. Theme Toggle Sync
    setupThemeToggle();

    // 10. Load Backend Data if available
    loadBackendData();
}

/**
 * Setup All Dropdowns and Click Outside Detection
 */
function setupDropdownHandlers() {
    const dropdownPairs = [
        { btn: 'exportReportBtn', menu: 'exportDropdown' },
        { btn: 'dateRangeBtn', menu: 'dateRangeModal' },
        { btn: 'headerFilterBtn', menu: 'filterDropdown' }
    ];

    dropdownPairs.forEach(({ btn, menu }) => {
        const btnEl = document.getElementById(btn);
        const menuEl = document.getElementById(menu);
        if (!btnEl || !menuEl) return;

        btnEl.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = menuEl.classList.contains('active');

            // Close all other dropdowns
            document.querySelectorAll('.custom-dropdown-box, .date-picker-modal').forEach(el => {
                if (el !== menuEl) el.classList.remove('active');
            });

            menuEl.classList.toggle('active', !isOpen);
        });

        menuEl.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    });

    // Close on outside click
    document.addEventListener('click', () => {
        document.querySelectorAll('.custom-dropdown-box, .date-picker-modal').forEach(menu => {
            menu.classList.remove('active');
        });
    });
}

/**
 * Setup Channel Filters
 */
function setupChannelFilters() {
    const filterItems = document.querySelectorAll('#filterDropdown .custom-dropdown-item');
    const resetBtn = document.getElementById('resetFilterBtn');

    filterItems.forEach(item => {
        item.addEventListener('click', function () {
            filterItems.forEach(el => el.classList.remove('active'));
            this.classList.add('active');
            currentChannel = this.getAttribute('data-filter') || 'all';
            document.getElementById('filterDropdown')?.classList.remove('active');
            loadBackendData();
        });
    });

    resetBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        filterItems.forEach(el => el.classList.remove('active'));
        document.querySelector('#filterDropdown [data-filter="all"]')?.classList.add('active');
        currentChannel = 'all';
        document.getElementById('filterDropdown')?.classList.remove('active');
        loadBackendData();
    });
}

/**
 * Initialize Sales & Profit Trend Line Chart
 */
function initSalesProfitTrendChart() {
    const canvas = document.getElementById('salesProfitTrendChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    if (!blueGradient) {
        blueGradient = ctx.createLinearGradient(0, 0, 0, 250);
        blueGradient.addColorStop(0, 'rgba(59, 130, 246, 0.20)');
        blueGradient.addColorStop(1, 'rgba(59, 130, 246, 0.00)');
    }

    if (!greenGradient) {
        greenGradient = ctx.createLinearGradient(0, 0, 0, 250);
        greenGradient.addColorStop(0, 'rgba(16, 185, 129, 0.20)');
        greenGradient.addColorStop(1, 'rgba(16, 185, 129, 0.00)');
    }

    const labels = ['01 Jun', '04 Jun', '07 Jun', '10 Jun', '13 Jun', '16 Jun', '19 Jun', '22 Jun', '25 Jun', '28 Jun'];
    const salesData = [7000, 8200, 9500, 8400, 12200, 9200, 10800, 15500, 21500, 17200];
    const profitData = [3800, 4200, 5800, 4900, 7600, 5300, 7100, 9400, 13800, 11200];

    const isDark = document.body.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? '#1E293B' : '#F1F5F9';
    const textColor = '#94A3B8';

    salesProfitChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Sales Revenue',
                    data: salesData,
                    borderColor: '#3B82F6',
                    backgroundColor: blueGradient,
                    fill: true,
                    tension: 0.38,
                    borderWidth: 2.5,
                    pointRadius: 3.5,
                    pointBackgroundColor: '#FFFFFF',
                    pointBorderColor: '#3B82F6',
                    pointBorderWidth: 2,
                    pointHoverRadius: 6,
                    pointHoverBackgroundColor: '#3B82F6',
                    pointHoverBorderColor: '#FFFFFF',
                    pointHoverBorderWidth: 2
                },
                {
                    label: 'Profit',
                    data: profitData,
                    borderColor: '#10B981',
                    backgroundColor: greenGradient,
                    fill: true,
                    tension: 0.38,
                    borderWidth: 2.5,
                    pointRadius: 3.5,
                    pointBackgroundColor: '#FFFFFF',
                    pointBorderColor: '#10B981',
                    pointBorderWidth: 2,
                    pointHoverRadius: 6,
                    pointHoverBackgroundColor: '#10B981',
                    pointHoverBorderColor: '#FFFFFF',
                    pointHoverBorderWidth: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 250,
                easing: 'easeOutQuart'
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#0F172A',
                    titleFont: { family: "'Poppins', sans-serif", size: 12 },
                    bodyFont: { family: "'Poppins', sans-serif", size: 12 },
                    padding: 10,
                    cornerRadius: 8,
                    callbacks: {
                        label: function (context) {
                            return `${context.dataset.label}: ₹${context.parsed.y.toLocaleString('en-IN')}`;
                        }
                    }
                }
            },
            interaction: {
                mode: 'index',
                intersect: false
            },
            scales: {
                x: {
                    grid: {
                        display: false,
                        drawBorder: false
                    },
                    ticks: {
                        font: { family: "'Poppins', sans-serif", size: 11.5 },
                        color: textColor
                    }
                },
                y: {
                    min: 0,
                    max: 25000,
                    ticks: {
                        stepSize: 5000,
                        font: { family: "'Poppins', sans-serif", size: 11.5 },
                        color: textColor,
                        callback: function (val) {
                            if (val === 0) return '₹0';
                            return `₹${val / 1000}K`;
                        }
                    },
                    grid: {
                        color: gridColor,
                        borderDash: [3, 3],
                        drawBorder: false
                    }
                }
            }
        }
    });
}

/**
 * Initialize Revenue by Category Donut Chart
 */
function initRevenueByCategoryChart() {
    const canvas = document.getElementById('categoryDonutChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    const categories = ['Electronics', 'Home & Living', 'Fashion', 'Sports', 'Others'];
    const percentages = [38.2, 22.6, 16.8, 12.4, 9.9];
    const colors = ['#4F46E5', '#0EA5E9', '#F59E0B', '#FB923C', '#EC4899'];

    categoryDonutChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: categories,
            datasets: [{
                data: percentages,
                backgroundColor: colors,
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '74%',
            animation: {
                duration: 250,
                easing: 'easeOutQuart'
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#0F172A',
                    titleFont: { family: "'Poppins', sans-serif", size: 12 },
                    bodyFont: { family: "'Poppins', sans-serif", size: 12 },
                    padding: 10,
                    cornerRadius: 8,
                    callbacks: {
                        label: function (context) {
                            return `${context.label}: ${context.raw}%`;
                        }
                    }
                }
            }
        }
    });
}

/**
 * Tab Navigation Setup
 */
function setupTabNavigation() {
    const tabs = document.querySelectorAll('.report-tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', function () {
            tabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            currentTab = this.getAttribute('data-tab') || 'overview';
            applyActiveReportView();
        });
    });
}

let liveReportAnalytics = null;

/**
 * Apply dataset, KPI values, and chart series based on active tab and channel filter
 */
function applyActiveReportView() {
    if (!liveReportAnalytics) return;

    const kpiRevenue = document.getElementById('kpiTotalRevenue');
    const kpiProfit = document.getElementById('kpiTotalProfit');
    const kpiOrders = document.getElementById('kpiTotalOrders');
    const kpiReturns = document.getElementById('kpiTotalReturns');

    const title1 = document.getElementById('kpiTitle1');
    const title2 = document.getElementById('kpiTitle2');
    const title3 = document.getElementById('kpiTitle3');
    const title4 = document.getElementById('kpiTitle4');

    const trendChartTitle = document.getElementById('trendChartTitle');
    const legend1Text = document.getElementById('legend1Text');
    const legend2Text = document.getElementById('legend2Text');
    const donutAmt = document.getElementById('donutCenterAmount');
    const tableSectionTitle = document.getElementById('tableSectionTitle');
    const tableHeaderRow = document.getElementById('tableHeaderRow');
    const tbody = document.getElementById('topPerformingTableBody');
    const searchVal = (document.getElementById('reportSearchInput')?.value || '').toLowerCase().trim();

    const kpis = liveReportAnalytics.kpis || {};
    const isEmpty = liveReportAnalytics.isEmpty === true;
    const topProducts = liveReportAnalytics.topProducts || [];
    const lowStockItems = liveReportAnalytics.lowStockItems || [];
    const purchaseItems = liveReportAnalytics.purchaseItems || [];
    const salesList = liveReportAnalytics.items || [];

    if (currentTab === 'inventory') {
        if (title1) title1.textContent = 'Total Inventory Value';
        if (title2) title2.textContent = 'Catalog Products';
        if (title3) title3.textContent = 'Low Stock SKUs';
        if (title4) title4.textContent = 'Active Orders';

        if (kpiRevenue) kpiRevenue.textContent = kpis.inventoryValue || '₹0.00';
        if (kpiProfit) kpiProfit.textContent = String(topProducts.length);
        if (kpiOrders) kpiOrders.textContent = String(kpis.lowStockCount || 0);
        if (kpiReturns) kpiReturns.textContent = String(kpis.totalOrders || 0);
        if (donutAmt) donutAmt.textContent = kpis.inventoryValue || '₹0';

        if (trendChartTitle) trendChartTitle.textContent = 'Stock Levels by Product';
        if (legend1Text) legend1Text.textContent = 'Current Stock';
        if (legend2Text) legend2Text.textContent = 'Threshold';
    } else if (currentTab === 'lowstock') {
        if (title1) title1.textContent = 'Low Stock Items';
        if (title2) title2.textContent = 'Total Products';
        if (title3) title3.textContent = 'Purchase Orders';
        if (title4) title4.textContent = 'Inventory Value';

        if (kpiRevenue) kpiRevenue.textContent = String(kpis.lowStockCount || 0);
        if (kpiProfit) kpiProfit.textContent = String(topProducts.length);
        if (kpiOrders) kpiOrders.textContent = String(kpis.purchaseCount || 0);
        if (kpiReturns) kpiReturns.textContent = kpis.inventoryValue || '₹0.00';
        if (donutAmt) donutAmt.textContent = kpis.inventoryValue || '₹0';

        if (trendChartTitle) trendChartTitle.textContent = 'Low Stock vs Reorder Threshold';
        if (legend1Text) legend1Text.textContent = 'Available Stock';
        if (legend2Text) legend2Text.textContent = 'Threshold';
    } else if (currentTab === 'purchase') {
        if (title1) title1.textContent = 'Total Purchases';
        if (title2) title2.textContent = 'Purchase Orders';
        if (title3) title3.textContent = 'Sales Revenue';
        if (title4) title4.textContent = 'Inventory Value';

        if (kpiRevenue) kpiRevenue.textContent = kpis.purchaseTotal || '₹0.00';
        if (kpiProfit) kpiProfit.textContent = String(kpis.purchaseCount || 0);
        if (kpiOrders) kpiOrders.textContent = kpis.totalSales || '₹0.00';
        if (kpiReturns) kpiReturns.textContent = kpis.inventoryValue || '₹0.00';
        if (donutAmt) donutAmt.textContent = kpis.purchaseTotal || '₹0';

        if (trendChartTitle) trendChartTitle.textContent = 'Purchase Orders Spend';
        if (legend1Text) legend1Text.textContent = 'Order Total';
        if (legend2Text) legend2Text.textContent = 'Units Ordered';
    } else {
        if (title1) title1.textContent = currentTab === 'profit' ? 'Gross Revenue' : 'Total Sales Revenue';
        if (title2) title2.textContent = 'Total Profit';
        if (title3) title3.textContent = 'Total Orders';
        if (title4) title4.textContent = 'Total Returns';

        if (kpiRevenue) kpiRevenue.textContent = kpis.totalSales || '₹0.00';
        if (kpiProfit) kpiProfit.textContent = kpis.totalProfit || '₹0.00';
        if (kpiOrders) kpiOrders.textContent = String(kpis.totalOrders != null ? kpis.totalOrders : 0);
        if (kpiReturns) kpiReturns.textContent = kpis.totalReturns || '₹0.00';
        if (donutAmt) donutAmt.textContent = kpis.totalSales || '₹0';

        if (trendChartTitle) trendChartTitle.textContent = currentTab === 'profit' ? 'Profit & Margin Trend' : 'Sales & Profit Trend';
        if (legend1Text) legend1Text.textContent = 'Sales Revenue';
        if (legend2Text) legend2Text.textContent = 'Profit';
    }

    // Update KPI trend badges dynamically so they mirror current period/filter state
    const periodLabel = (currentStartDate || currentEndDate) ? 'filtered range' : 'all recorded data';
    document.querySelectorAll('.trend-period-text').forEach(el => {
        el.textContent = periodLabel;
    });
    const hasSalesInPeriod = (kpis.totalOrders || 0) > 0;
    const setBadge = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setBadge('kpiTrendBadge1', hasSalesInPeriod ? 'Active' : '0%');
    setBadge('kpiTrendBadge2', (kpis.rawProfit || 0) > 0 ? 'Active' : '0%');
    setBadge('kpiTrendBadge3', `${kpis.totalOrders || 0} orders`);
    setBadge('kpiTrendBadge4', (kpis.rawReturns || 0) > 0 ? 'Alert' : '0%');

    // Update table headers & rows dynamically according to active tab & filters
    if (tbody && tableHeaderRow) {
        if (currentTab === 'lowstock') {
            if (tableSectionTitle) tableSectionTitle.textContent = 'Low Stock & Out of Stock Products';
            tableHeaderRow.innerHTML = '<th class="col-rank">#</th><th>Product Name</th><th>Category</th><th>Stock</th><th>Threshold</th><th>Status</th>';
            const rows = lowStockItems.filter(i => !searchVal || JSON.stringify(i).toLowerCase().includes(searchVal));
            tbody.innerHTML = rows.length === 0
                ? '<tr><td colspan="6" style="text-align:center; padding:36px 16px; color:#64748B; font-size:13px;">No active low-stock alerts match your filters.</td></tr>'
                : rows.map((p, idx) => `
                    <tr>
                        <td class="col-rank">${idx + 1}</td>
                        <td class="col-product">${p.name}</td>
                        <td class="col-category">${p.category || 'General'}</td>
                        <td class="col-units">${p.stock ?? 0}</td>
                        <td class="col-revenue">${p.threshold ?? 0}</td>
                        <td class="col-growth">${p.availabilityStatus || 'Low Stock'}</td>
                    </tr>
                `).join('');
        } else if (currentTab === 'purchase') {
            if (tableSectionTitle) tableSectionTitle.textContent = 'Purchase Orders Report';
            tableHeaderRow.innerHTML = '<th class="col-rank">#</th><th>PO Number</th><th>Supplier</th><th>Order Date</th><th>Amount</th><th>Status</th>';
            const rows = purchaseItems.filter(i => !searchVal || JSON.stringify(i).toLowerCase().includes(searchVal));
            tbody.innerHTML = rows.length === 0
                ? '<tr><td colspan="6" style="text-align:center; padding:36px 16px; color:#64748B; font-size:13px;">No purchase orders match the selected date range.</td></tr>'
                : rows.map((po, idx) => `
                    <tr>
                        <td class="col-rank">${idx + 1}</td>
                        <td class="col-product">${po.poNumber || '-'}</td>
                        <td class="col-category">${po.supplier || '-'}</td>
                        <td class="col-units">${po.orderDate || '-'}</td>
                        <td class="col-revenue">₹${Number(po.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td class="col-growth">${po.status || 'Pending'}</td>
                    </tr>
                `).join('');
        } else {
            if (tableSectionTitle) {
                tableSectionTitle.textContent = currentTab === 'inventory'
                    ? 'Inventory Stock Valuation'
                    : (currentTab === 'sales' ? 'Product Sales Performance' : 'Top Performing Products');
            }
            tableHeaderRow.innerHTML = '<th class="col-rank">#</th><th>Product Name</th><th>Category</th><th>Units Sold</th><th>Revenue</th><th>Current Stock</th>';
            const rows = topProducts.filter(i => !searchVal || JSON.stringify(i).toLowerCase().includes(searchVal));
            tbody.innerHTML = (isEmpty || rows.length === 0)
                ? '<tr><td colspan="6" style="text-align:center; padding:36px 16px; color:#64748B; font-size:13px;">No matching report records for the selected filters.</td></tr>'
                : rows.slice(0, 10).map((p, idx) => `
                    <tr>
                        <td class="col-rank">${idx + 1}</td>
                        <td class="col-product">${p.name}</td>
                        <td class="col-category">${p.category || 'General'}</td>
                        <td class="col-units">${p.sold != null ? p.sold : 0}</td>
                        <td class="col-revenue">${p.revenue || '₹0.00'}</td>
                        <td class="col-growth">${p.stock != null ? p.stock + ' in stock' : '-'}</td>
                    </tr>
                `).join('');
        }
    }

    // Update Line Chart based on active tab & filtered records
    if (salesProfitChart) {
        if (currentTab === 'purchase') {
            if (purchaseItems.length === 0) {
                salesProfitChart.data.labels = ['No Data'];
                salesProfitChart.data.datasets[0].data = [0];
                salesProfitChart.data.datasets[1].data = [0];
            } else {
                const slice = purchaseItems.slice(0, 10);
                salesProfitChart.data.labels = slice.map(po => po.poNumber || po.orderDate || 'PO');
                salesProfitChart.data.datasets[0].data = slice.map(po => Number(po.totalAmount) || 0);
                salesProfitChart.data.datasets[1].data = slice.map(po => Number(po.quantity) || 0);
            }
        } else if (currentTab === 'inventory' || currentTab === 'lowstock') {
            const src = currentTab === 'lowstock' ? lowStockItems : topProducts;
            if (src.length === 0) {
                salesProfitChart.data.labels = ['No Data'];
                salesProfitChart.data.datasets[0].data = [0];
                salesProfitChart.data.datasets[1].data = [0];
            } else {
                const slice = src.slice(0, 10);
                salesProfitChart.data.labels = slice.map(p => p.name || 'Item');
                salesProfitChart.data.datasets[0].data = slice.map(p => Number(p.stock) || 0);
                salesProfitChart.data.datasets[1].data = slice.map(p => Number(p.threshold) || 0);
            }
        } else if (isEmpty || salesList.length === 0) {
            salesProfitChart.data.labels = ['No Data'];
            salesProfitChart.data.datasets[0].data = [0];
            salesProfitChart.data.datasets[1].data = [0];
        } else {
            const slice = salesList.slice(0, 10);
            salesProfitChart.data.labels = slice.map(s => s.invoiceNumber || s.saleDate || 'Sale');
            salesProfitChart.data.datasets[0].data = slice.map(s => s.totalAmount || 0);
            salesProfitChart.data.datasets[1].data = slice.map(s => Math.round((s.totalAmount || 0) * 0.25));
        }
        salesProfitChart.update();
    }
}

/**
 * Setup Date Range Picker with Presets & Custom Date Range Validation (always current year)
 */
function setupDateRangePicker() {
    const dateRangeText = document.getElementById('dateRangeText');
    const presetButtons = document.querySelectorAll('.date-preset-btn');
    const customStartDate = document.getElementById('customStartDate');
    const customEndDate = document.getElementById('customEndDate');
    const applyCustomBtn = document.getElementById('applyCustomDateBtn');
    const errorText = document.getElementById('dateRangeError');

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const fmtLabel = (d) => `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;

    const monthStart = new Date(curYear, curMonth, 1);
    const monthEnd = new Date(curYear, curMonth + 1, 0);
    const lastMonthStart = new Date(curYear, curMonth - 1, 1);
    const lastMonthEnd = new Date(curYear, curMonth, 0);
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const yearStart = new Date(curYear, 0, 1);

    const presetDefinitions = {
        all: { btn: `All Time`, pill: `01 Jan ${curYear} – 31 Dec ${curYear}`, start: '', end: '' },
        this_month: { btn: `This Month (${fmtLabel(monthStart).slice(0, 6)} - ${fmtLabel(monthEnd)})`, pill: `${fmtLabel(monthStart)} – ${fmtLabel(monthEnd)}`, start: toIso(monthStart), end: toIso(monthEnd) },
        last_month: { btn: `Last Month (${fmtLabel(lastMonthStart).slice(0, 6)} - ${fmtLabel(lastMonthEnd)})`, pill: `${fmtLabel(lastMonthStart)} – ${fmtLabel(lastMonthEnd)}`, start: toIso(lastMonthStart), end: toIso(lastMonthEnd) },
        last_7: { btn: 'Last 7 Days', pill: `${fmtLabel(weekAgo)} – ${fmtLabel(now)}`, start: toIso(weekAgo), end: toIso(now) },
        today: { btn: `Today (${fmtLabel(now)})`, pill: fmtLabel(now), start: toIso(now), end: toIso(now) },
        ytd: { btn: `Year to Date (${curYear})`, pill: `${fmtLabel(yearStart)} – ${fmtLabel(now)}`, start: toIso(yearStart), end: toIso(now) }
    };

    if (dateRangeText) {
        dateRangeText.textContent = presetDefinitions.all.pill;
    }
    if (customStartDate) customStartDate.value = toIso(monthStart);
    if (customEndDate) customEndDate.value = toIso(monthEnd);

    presetButtons.forEach(btn => {
        const key = btn.getAttribute('data-preset');
        if (key && presetDefinitions[key]) {
            btn.textContent = presetDefinitions[key].btn;
        }
        btn.addEventListener('click', function () {
            presetButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            const preset = presetDefinitions[this.getAttribute('data-preset')] || presetDefinitions.all;
            currentStartDate = preset.start;
            currentEndDate = preset.end;
            if (dateRangeText) {
                dateRangeText.textContent = preset.pill;
            }
            if (customStartDate && preset.start) customStartDate.value = preset.start;
            if (customEndDate && preset.end) customEndDate.value = preset.end;

            document.getElementById('dateRangeModal')?.classList.remove('active');
            loadBackendData();
        });
    });

    // Custom Date Range Handler with Validation
    applyCustomBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const startVal = customStartDate?.value;
        const endVal = customEndDate?.value;

        if (!startVal || !endVal) {
            if (errorText) {
                errorText.textContent = 'Please enter both start and end dates.';
                errorText.style.display = 'block';
            }
            return;
        }

        const startDate = new Date(startVal + 'T00:00:00');
        const endDate = new Date(endVal + 'T23:59:59');

        if (startDate > endDate) {
            if (errorText) {
                errorText.textContent = 'Start date cannot be after end date.';
                errorText.style.display = 'block';
            }
            return;
        }

        if (errorText) errorText.style.display = 'none';

        currentStartDate = startVal;
        currentEndDate = endVal;

        if (dateRangeText) {
            dateRangeText.textContent = `${fmtLabel(startDate)} – ${fmtLabel(endDate)}`;
        }

        presetButtons.forEach(b => b.classList.remove('active'));
        document.getElementById('dateRangeModal')?.classList.remove('active');
        loadBackendData();
    });
}

/**
 * Setup Real-Time Search Filter on Table
 */
function setupSearchFilter() {
    const searchInput = document.getElementById('reportSearchInput');
    const clearBtn = document.getElementById('clearSearchBtn');
    const tableBody = document.getElementById('topPerformingTableBody');
    if (!searchInput || !tableBody) return;

    let rafId = null;

    searchInput.addEventListener('input', () => {
        const query = searchInput.value.toLowerCase().trim();
        if (clearBtn) {
            clearBtn.style.display = query.length > 0 ? 'block' : 'none';
        }

        if (rafId) cancelAnimationFrame(rafId);

        rafId = requestAnimationFrame(() => {
            const rows = tableBody.querySelectorAll('tr:not(#noResultsRow)');
            let visibleCount = 0;

            rows.forEach(row => {
                const text = row.textContent.toLowerCase();
                const matches = text.includes(query);
                row.style.display = matches ? '' : 'none';
                if (matches) visibleCount++;
            });

            let noRow = document.getElementById('noResultsRow');
            if (visibleCount === 0) {
                if (!noRow) {
                    noRow = document.createElement('tr');
                    noRow.id = 'noResultsRow';
                    noRow.innerHTML = `<td colspan="6" style="text-align: center; padding: 24px; color: var(--text-muted); font-size: 13px;">No matching products found</td>`;
                    tableBody.appendChild(noRow);
                }
            } else if (noRow) {
                noRow.remove();
            }
        });
    });

    clearBtn?.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.style.display = 'none';
        const rows = tableBody.querySelectorAll('tr:not(#noResultsRow)');
        rows.forEach(r => r.style.display = '');
        document.getElementById('noResultsRow')?.remove();
    });
}

/**
 * Setup Export Functionality (CSV, Excel, PDF)
 */
function setupExportHandlers() {
    const triggerCsvDownload = (filename) => {
        const kpis = (liveReportAnalytics && liveReportAnalytics.kpis) || {};
        const topProds = (liveReportAnalytics && liveReportAnalytics.topProducts) || [];
        const cats = (liveReportAnalytics && liveReportAnalytics.categoryBreakdown) || [];
        const isEmpty = !liveReportAnalytics || (liveReportAnalytics.isEmpty === true && topProds.length === 0 && cats.length === 0);

        if (isEmpty) {
            if (window.QuantixCSV) {
                window.QuantixCSV.exportRows(filename || 'quantix_report.csv', ['Metric', 'Value'], [], {
                    emptyMessage: 'No report data available to export.'
                });
            }
            return;
        }

        const headers = ['Section', 'Item', 'Category', 'Metric / Units Sold', 'Revenue / Contribution', 'Current Stock / Notes'];
        const exportRows = [
            ['Summary KPI', 'Total Sales Revenue', '', '', kpis.totalSales || '₹0.00', ''],
            ['Summary KPI', 'Total Profit', '', '', kpis.totalProfit || '₹0.00', ''],
            ['Summary KPI', 'Total Orders', '', String(kpis.totalOrders != null ? kpis.totalOrders : 0), '', ''],
            ['Summary KPI', 'Total Returns', '', '', kpis.totalReturns || '₹0.00', '']
        ];

        topProds.forEach((p, idx) => {
            exportRows.push([
                'Top Product #' + (idx + 1),
                p.name || '',
                p.category || 'General',
                String(p.sold != null ? p.sold : 0),
                p.revenue || '₹0.00',
                `${p.stock != null ? p.stock : 0} (${p.lifecycleStatus || 'Active'} / ${p.availabilityStatus || ''})`
            ]);
        });

        cats.forEach(c => {
            exportRows.push([
                'Category Revenue',
                c.category || '',
                c.category || '',
                '',
                `${c.percentage != null ? c.percentage : 0}%`,
                ''
            ]);
        });

        if (window.QuantixCSV) {
            window.QuantixCSV.exportRows(filename || `quantix_report_${new Date().toISOString().slice(0, 10)}.csv`, headers, exportRows, {
                emptyMessage: 'No report data available to export.'
            });
        }
    };

    document.getElementById('exportCsvBtn')?.addEventListener('click', (e) => {
        e.preventDefault();
        triggerCsvDownload(`quantix_report_${new Date().toISOString().slice(0, 10)}.csv`);
        document.getElementById('exportDropdown')?.classList.remove('active');
    });

    document.getElementById('exportExcelBtn')?.addEventListener('click', (e) => {
        e.preventDefault();
        triggerCsvDownload(`quantix_report_excel_${new Date().toISOString().slice(0, 10)}.csv`);
        document.getElementById('exportDropdown')?.classList.remove('active');
    });

    document.getElementById('exportPdfBtn')?.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('exportDropdown')?.classList.remove('active');
        window.print();
    });

    document.getElementById('downloadIconBtn')?.addEventListener('click', (e) => {
        e.preventDefault();
        triggerCsvDownload(`quantix_reports_${new Date().toISOString().slice(0, 10)}.csv`);
    });
}

/**
 * Setup Theme Toggle with Instant Chart Synchronization
 */
function setupThemeToggle() {
    const themeBtn = document.getElementById('themeToggleBtn');
    if (!themeBtn) return;

    if (localStorage.getItem('theme') === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
        themeBtn.innerHTML = '<i data-lucide="moon" id="themeIcon"></i>';
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    themeBtn.addEventListener('click', () => {
        const currentTheme = document.body.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

        if (newTheme === 'dark') {
            document.body.setAttribute('data-theme', 'dark');
            themeBtn.innerHTML = '<i data-lucide="moon" id="themeIcon"></i>';
            localStorage.setItem('theme', 'dark');
        } else {
            document.body.removeAttribute('data-theme');
            themeBtn.innerHTML = '<i data-lucide="sun" id="themeIcon"></i>';
            localStorage.setItem('theme', 'light');
        }

        if (typeof lucide !== 'undefined') lucide.createIcons();

        if (salesProfitChart) {
            const isDark = newTheme === 'dark';
            salesProfitChart.options.scales.x.ticks.color = '#94A3B8';
            salesProfitChart.options.scales.y.ticks.color = '#94A3B8';
            salesProfitChart.options.scales.y.grid.color = isDark ? '#1E293B' : '#F1F5F9';
            salesProfitChart.update('none');
        }
    });
}

/**
 * Backend Data Integration (Live Workspace Analytics)
 */
async function loadBackendData() {
    try {
        const params = new URLSearchParams();
        if (currentStartDate) params.set('startDate', currentStartDate);
        if (currentEndDate) params.set('endDate', currentEndDate);
        if (currentChannel && currentChannel !== 'all') params.set('channel', currentChannel);
        const query = params.toString() ? `?${params.toString()}` : '';
        const res = await fetch(`/api/reports/analytics${query}`);
        if (!res.ok) return;
        const data = await res.json();
        liveReportAnalytics = data;

        const kpis = data.kpis || {};
        const isEmpty = data.isEmpty === true;

        applyActiveReportView();

        // Category Donut & Legend
        const catBreakdown = data.categoryBreakdown || [];
        const legendList = document.getElementById('categoryLegendList');
        const colors = ['#4F46E5', '#0EA5E9', '#F59E0B', '#FB923C', '#EC4899', '#10B981'];
        if (categoryDonutChart) {
            if (isEmpty || catBreakdown.length === 0) {
                categoryDonutChart.data.labels = ['No Data'];
                categoryDonutChart.data.datasets[0].data = [100];
                categoryDonutChart.data.datasets[0].backgroundColor = ['#E2E8F0'];
                categoryDonutChart.update();
                if (legendList) {
                    legendList.innerHTML = '<div style="color:#64748B; font-size:12.5px; padding:12px 0;">No category revenue yet.</div>';
                }
            } else {
                categoryDonutChart.data.labels = catBreakdown.map(c => c.category);
                categoryDonutChart.data.datasets[0].data = catBreakdown.map(c => c.percentage);
                categoryDonutChart.data.datasets[0].backgroundColor = catBreakdown.map((_, i) => colors[i % colors.length]);
                categoryDonutChart.update();
                if (legendList) {
                    legendList.innerHTML = catBreakdown.map((c, i) => `
                        <div class="category-legend-row">
                            <div class="category-name-group">
                                <span class="category-color-dot" style="background: ${colors[i % colors.length]};"></span>
                                <span>${c.category}</span>
                            </div>
                            <span class="category-percentage-val">${c.percentage}%</span>
                        </div>
                    `).join('');
                }
            }
        }

        // Key Insights
        const insightsList = document.getElementById('insightsItemsList');
        if (insightsList) {
            if (isEmpty) {
                insightsList.innerHTML = `
                    <div class="insight-item-box">
                        <div class="insight-icon-square blue"><i data-lucide="info"></i></div>
                        <div class="insight-text-content">
                            <h4 class="insight-title">No workspace activity recorded yet</h4>
                            <p class="insight-subtitle">Add products and record sales transactions to unlock real-time insights.</p>
                        </div>
                    </div>
                `;
                if (typeof lucide !== 'undefined') lucide.createIcons();
            } else {
                const topCat = catBreakdown.length > 0 ? catBreakdown[0] : null;
                insightsList.innerHTML = `
                    <div class="insight-item-box">
                        <div class="insight-icon-square green"><i data-lucide="trending-up"></i></div>
                        <div class="insight-text-content">
                            <h4 class="insight-title">Total recorded revenue: ${kpis.totalSales || '₹0.00'}</h4>
                            <p class="insight-subtitle">Across ${kpis.totalOrders || 0} sales transactions in this workspace.</p>
                        </div>
                    </div>
                    ${topCat ? `
                    <div class="insight-item-box">
                        <div class="insight-icon-square purple"><i data-lucide="box"></i></div>
                        <div class="insight-text-content">
                            <h4 class="insight-title">${topCat.category} leads category performance</h4>
                            <p class="insight-subtitle">Contributing ${topCat.percentage}% of recorded total.</p>
                        </div>
                    </div>` : ''}
                    <div class="insight-item-box">
                        <div class="insight-icon-square amber"><i data-lucide="alert-triangle"></i></div>
                        <div class="insight-text-content">
                            <div class="insight-text-header">
                                <h4 class="insight-title">Low stock alert</h4>
                                <a href="stock.html" class="insight-details-link">View Details →</a>
                            </div>
                            <p class="insight-subtitle">${kpis.lowStockCount || 0} products are at or below minimum threshold.</p>
                        </div>
                    </div>
                `;
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }
    } catch (e) {
        console.error('Failed to load report analytics', e);
    }
}
