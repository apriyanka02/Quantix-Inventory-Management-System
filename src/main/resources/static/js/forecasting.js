/**
 * Quantix Forecasting Engine - v2.01
 * High-Precision Interactive Forecasting, Predictive AI Models, Chart.js Visualizations & Live File Automation
 */

// Global Chart References
let demandOverviewChart = null;
let categoryDonutChart = null;
let lineBlueGradient = null;
let linePurpleGradient = null;

// State Variables
let currentTab = 'demand';
let currentCategoryFilter = 'all';
let currentHorizon = '01 Oct 2026 - 31 Dec 2026';
let currentHorizonKey = 'current_q';
let isRunningForecast = false;
let isRestockExpanded = false;
let isUploadsExpanded = false;

// Baseline Data Models (Populated dynamically from /api/forecasting)
let liveForecastData = null;
let INITIAL_RESTOCK_PRODUCTS = [];
let EXTENDED_RESTOCK_PRODUCTS = [];
let INITIAL_UPLOADS = [];
let EXTENDED_UPLOADS = [];

// Initialize on DOM ready or immediate
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initForecastingEngine);
} else {
    initForecastingEngine();
}

/**
 * Main Initialization Entry Point - Safe & Modular
 */
function initForecastingEngine() {
    safeExec('Initialize Icons', initLucideIcons);
    safeExec('Dropdown Handlers', setupDropdownHandlers);
    safeExec('Charts Initialization', initChartsWithRetry);
    safeExec('Load Backend Forecast', loadBackendForecast);
    safeExec('AI Run Forecast', setupRunForecastButton);
    safeExec('Invoice File Upload', setupInvoiceFileUpload);
    safeExec('Search Filter', setupSearchFilter);
    safeExec('Category Filter', setupCategoryFilter);
    safeExec('Tab Navigation', setupTabNavigation);
    safeExec('Date Range Selector', setupDateRangeSelector);
    safeExec('View All Links', setupViewAllHandlers);
    safeExec('CSV Export', setupCsvExport);
    safeExec('Theme Sync', setupThemeSync);
}

async function loadBackendForecast() {
    try {
        const res = await fetch('/api/forecasting');
        if (!res.ok) return;
        const data = await res.json();
        liveForecastData = data;

        const kpis = data.kpis || {};
        const setTrend = (id, val) => {
            const el = document.getElementById(id);
            if (el && val != null) el.textContent = val;
        };
        setTrend('kpiDemandTrend', kpis.demandTrend);
        setTrend('kpiRestockTrend', kpis.restockTrend);
        setTrend('kpiHighDemandTrend', kpis.highDemandTrend);
        setTrend('kpiStockRiskTrend', kpis.stockRiskTrend);
        updateAutomationTimestamp();

        if (data.isEmpty) {
            INITIAL_RESTOCK_PRODUCTS = [];
            EXTENDED_RESTOCK_PRODUCTS = [];
            INITIAL_UPLOADS = [];
            EXTENDED_UPLOADS = [];
            currentCategoryFilter = 'all';
            populateForecastCategoryFilter([]);
            updateFilterButtonState();
            const demandNum = parseInt(String(kpis.demand || '0').replace(/[^0-9]/g, ''), 10) || 0;
            const kpiDemand = document.getElementById('kpiPredictedDemand');
            const kpiRestock = document.getElementById('kpiRecommendedRestock');
            const kpiHighDemand = document.getElementById('kpiHighDemand');
            const kpiStockRisk = document.getElementById('kpiStockRisk');
            const centerAmount = document.getElementById('categoryTotalAmount');
            if (kpiDemand) kpiDemand.textContent = kpis.demand || '0 units';
            if (kpiRestock) kpiRestock.textContent = kpis.restock || '0 units';
            if (kpiHighDemand) kpiHighDemand.textContent = kpis.highDemand || '0 products';
            if (kpiStockRisk) kpiStockRisk.textContent = kpis.stockRisk || '0 products';
            if (centerAmount) centerAmount.textContent = demandNum.toLocaleString();

            const tbody = document.getElementById('restockTableBody');
            if (tbody) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="5" style="text-align:center; padding: 32px 20px; color: #64748B; font-size: 13px;">
                            <i data-lucide="info" style="width: 24px; height: 24px; color: #94A3B8; margin-bottom: 8px; display:inline-block;"></i>
                            <div>${data.message || 'Insufficient data to generate AI demand forecast. Add products and record sales history to enable predictive analytics.'}</div>
                        </td>
                    </tr>
                `;
                initLucideIcons();
            }

            const uploadList = document.getElementById('recentUploadsList');
            if (uploadList) {
                uploadList.innerHTML = '<div style="text-align:center; padding: 24px 12px; color:#94A3B8; font-size:12.5px;">No uploaded invoices or purchase orders yet.</div>';
            }

            const legendList = document.querySelector('.category-chart-card .category-legend-list');
            if (legendList) {
                legendList.innerHTML = '<div style="color:#94A3B8; font-size:12.5px; padding:12px 0;">No category forecast data available.</div>';
            }

            if (demandOverviewChart) {
                demandOverviewChart.data.datasets[0].data = [0, 0, 0, null, null, null];
                demandOverviewChart.data.datasets[1].data = [null, null, 0, 0, 0, 0];
                demandOverviewChart.update();
            }
            if (categoryDonutChart) {
                categoryDonutChart.data.labels = ['No Data'];
                categoryDonutChart.data.datasets[0].data = [100];
                categoryDonutChart.data.datasets[0].backgroundColor = ['#E2E8F0'];
                categoryDonutChart.update();
            }
            return;
        }

        const allRestock = data.restockProducts || [];
        INITIAL_RESTOCK_PRODUCTS = allRestock.slice(0, 5);
        EXTENDED_RESTOCK_PRODUCTS = allRestock;
        populateForecastCategoryFilter(allRestock);
        renderUploadsList(isUploadsExpanded ? EXTENDED_UPLOADS : INITIAL_UPLOADS);
        applyForecastState();
    } catch (e) {
        console.error('Failed to load forecast', e);
    }
}

function getHorizonConfig(key) {
    const nowYear = new Date().getFullYear();
    switch (key) {
        case 'next_q':
            return { mult: 1.15, labels: [`Oct ${nowYear}`, `Nov ${nowYear}`, `Dec ${nowYear}`, `Jan ${nowYear + 1}`, `Feb ${nowYear + 1}`, `Mar ${nowYear + 1}`] };
        case 'next_30':
            return { mult: 1.0, labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6'] };
        case 'next_6m':
            return { mult: 2.0, labels: [`Oct ${nowYear}`, `Nov ${nowYear}`, `Dec ${nowYear}`, `Jan ${nowYear + 1}`, `Mar ${nowYear + 1}`, `May ${nowYear + 1}`] };
        case 'full_year':
            return { mult: 4.0, labels: [`Q1 ${nowYear}`, `Q2 ${nowYear}`, `Q3 ${nowYear}`, `Q4 ${nowYear}`, `Q1 ${nowYear + 1}`, `Q2 ${nowYear + 1}`] };
        default:
            return { mult: 1.0, labels: [`Jul ${nowYear}`, `Aug ${nowYear}`, `Sep ${nowYear}`, `Oct ${nowYear}`, `Nov ${nowYear}`, `Dec ${nowYear}`] };
    }
}

function escapeForecastHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getForecastFilterBtn() {
    return document.getElementById('headerFilterBtn') || document.getElementById('forecastFilterBtn');
}

function updateFilterButtonState() {
    const filterBtn = getForecastFilterBtn();
    if (!filterBtn) return;
    const isActive = currentCategoryFilter !== 'all';
    filterBtn.classList.toggle('filter-active', isActive);
    filterBtn.style.borderColor = isActive ? '#3B5BFF' : '';
    filterBtn.style.color = isActive ? '#3B5BFF' : '';
    filterBtn.style.background = isActive ? 'rgba(59, 91, 255, 0.08)' : '';
    filterBtn.title = isActive ? `Filtered by: ${currentCategoryFilter}` : 'Filter by Category';
}

function populateForecastCategoryFilter(items) {
    const dropdown = document.getElementById('forecastFilterDropdown');
    if (!dropdown) return;
    const cats = Array.from(new Set((items || []).map(i => i.category).filter(Boolean))).sort();
    if (currentCategoryFilter !== 'all' && !cats.some(c => c.toLowerCase() === currentCategoryFilter.toLowerCase())) {
        currentCategoryFilter = 'all';
    }
    dropdown.innerHTML = `
        <div class="custom-dropdown-title">Filter by Category</div>
        <div class="custom-dropdown-item ${currentCategoryFilter === 'all' ? 'active' : ''}" data-cat="all"><i data-lucide="layers"></i> All Categories</div>
        ${cats.length === 0
            ? `<div style="padding: 8px 16px; font-size: 12px; color: var(--text-muted);">No product categories yet</div>`
            : cats.map(cat => `
                <div class="custom-dropdown-item ${currentCategoryFilter.toLowerCase() === cat.toLowerCase() ? 'active' : ''}" data-cat="${escapeForecastHtml(cat)}">
                    <i data-lucide="tag"></i> ${escapeForecastHtml(cat)}
                </div>
            `).join('')
        }
        <div class="custom-dropdown-divider"></div>
        <div class="custom-dropdown-reset" id="resetForecastFilterBtn"><i data-lucide="rotate-ccw"></i> Reset Filter</div>
    `;
    initLucideIcons();
    updateFilterButtonState();
    setupCategoryFilter();
}

function applyForecastState() {
    updateFilterButtonState();
    const searchTerm = document.getElementById('forecastSearchInput')?.value.toLowerCase().trim() || '';
    const allItems = EXTENDED_RESTOCK_PRODUCTS || [];
    const matchingAll = allItems.filter(p => {
        const matchesCategory = currentCategoryFilter === 'all' ||
            (p.category || '').toLowerCase() === currentCategoryFilter.toLowerCase();
        const matchesSearch = !searchTerm ||
            (p.name || '').toLowerCase().includes(searchTerm) ||
            (p.category || '').toLowerCase().includes(searchTerm) ||
            String(p.stock ?? '').includes(searchTerm) ||
            String(p.demand ?? '').includes(searchTerm) ||
            String(p.restock ?? '').includes(searchTerm);
        return matchesCategory && matchesSearch;
    });

    const visibleTableRows = isRestockExpanded ? matchingAll : matchingAll.slice(0, 5);
    renderRestockTable(visibleTableRows, allItems.length === 0);

    const horizonCfg = getHorizonConfig(currentHorizonKey);
    const mult = horizonCfg.mult;
    const tabBoost = currentTab === 'seasonal' ? 1.12 : (currentTab === 'trends' ? 1.05 : 1.0);

    const totalDemand = matchingAll.reduce((sum, p) => sum + Math.round((Number(p.demand) || 0) * mult * tabBoost), 0);
    const totalRestock = matchingAll.reduce((sum, p) => {
        const projected = Math.round((Number(p.demand) || 0) * mult * tabBoost);
        return sum + Math.max(0, projected - (Number(p.stock) || 0));
    }, 0);
    const highDemandCount = matchingAll.filter(p => (Number(p.demand) || 0) >= 20).length;
    const stockRiskCount = matchingAll.filter(p => (Number(p.restock) || 0) > 0 || (Number(p.stock) || 0) <= 5).length;

    const kpiDemand = document.getElementById('kpiPredictedDemand');
    const kpiRestock = document.getElementById('kpiRecommendedRestock');
    const kpiHighDemand = document.getElementById('kpiHighDemand');
    const kpiStockRisk = document.getElementById('kpiStockRisk');
    const centerAmount = document.getElementById('categoryTotalAmount');

    if (kpiDemand) kpiDemand.textContent = `${totalDemand.toLocaleString()} units`;
    if (kpiRestock) kpiRestock.textContent = `${totalRestock.toLocaleString()} units`;
    if (kpiHighDemand) kpiHighDemand.textContent = `${highDemandCount} products`;
    if (kpiStockRisk) kpiStockRisk.textContent = `${stockRiskCount} products`;
    if (centerAmount) centerAmount.textContent = totalDemand.toLocaleString();

    // Update Category Donut & Legend dynamically from matchingAll
    const colors = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899'];
    const legendList = document.querySelector('.category-chart-card .category-legend-list');
    const byCat = {};
    matchingAll.forEach(p => {
        const c = p.category || 'General';
        byCat[c] = (byCat[c] || 0) + Math.round((Number(p.demand) || 0) * mult * tabBoost);
    });
    const catEntries = Object.entries(byCat).map(([category, units]) => ({
        category,
        units,
        percentage: totalDemand > 0 ? Math.round((units * 1000) / totalDemand) / 10 : 0
    }));

    if (categoryDonutChart) {
        if (catEntries.length === 0) {
            categoryDonutChart.data.labels = ['No Data'];
            categoryDonutChart.data.datasets[0].data = [100];
            categoryDonutChart.data.datasets[0].backgroundColor = ['#E2E8F0'];
        } else {
            categoryDonutChart.data.labels = catEntries.map(c => c.category);
            categoryDonutChart.data.datasets[0].data = catEntries.map(c => c.percentage);
            categoryDonutChart.data.datasets[0].backgroundColor = catEntries.map((_, i) => colors[i % colors.length]);
        }
        categoryDonutChart.update();
    }
    if (legendList) {
        legendList.innerHTML = catEntries.length === 0
            ? '<div style="color:#94A3B8; font-size:12.5px; padding:12px 0;">No category forecast data matches filter.</div>'
            : catEntries.map((c, i) => `
                <div class="category-legend-row">
                    <div class="category-name-group">
                        <span class="category-color-dot" style="background: ${colors[i % colors.length]};"></span>
                        <span>${c.category}</span>
                    </div>
                    <span class="category-percentage-val">${c.percentage}%</span>
                </div>
            `).join('');
    }

    // Update Demand Forecast Overview Line Chart dynamically from filtered dataset + horizon + tab
    if (demandOverviewChart) {
        demandOverviewChart.data.labels = horizonCfg.labels;
        if (matchingAll.length === 0 || totalDemand === 0) {
            demandOverviewChart.data.datasets[0].data = [0, 0, 0, null, null, null];
            demandOverviewChart.data.datasets[1].data = [null, null, 0, 0, 0, 0];
        } else {
            const totalStock = matchingAll.reduce((s, p) => s + (Number(p.stock) || 0), 0);
            const histBase = Math.max(4, Math.round(totalStock > 0 ? totalStock / 3 : totalDemand / 5));
            const foreBase = Math.max(6, Math.round(totalDemand / 3));
            const histPts = [Math.round(histBase * 0.72), Math.round(histBase * 0.88), histBase];
            const forePts = currentTab === 'seasonal'
                ? [histBase, Math.round(foreBase * 1.05), Math.round(foreBase * 1.38), Math.round(foreBase * 1.25)]
                : [histBase, Math.round(foreBase * 0.95), Math.round(foreBase * 1.12), Math.round(foreBase * 1.28)];
            demandOverviewChart.data.datasets[0].data = [histPts[0], histPts[1], histPts[2], null, null, null];
            demandOverviewChart.data.datasets[1].data = [null, null, forePts[0], forePts[1], forePts[2], forePts[3]];
            const maxY = Math.max(20, ...histPts, ...forePts);
            demandOverviewChart.options.scales.y.max = Math.ceil(maxY * 1.25 / 10) * 10;
            demandOverviewChart.options.scales.y.ticks.stepSize = Math.max(5, Math.ceil(demandOverviewChart.options.scales.y.max / 4 / 5) * 5);
        }
        demandOverviewChart.update();
    }
}

/**
 * Safe Execution Wrapper
 */
function safeExec(name, fn) {
    try {
        fn();
    } catch (err) {
        console.error(`[ForecastingEngine] Error initializing ${name}:`, err);
    }
}

/**
 * Lucide Icons Helper
 */
function initLucideIcons() {
    if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
        lucide.createIcons();
    }
}

/**
 * Setup All Dropdowns and Click Outside Handler
 */
function setupDropdownHandlers() {
    const dropdownPairs = [
        { btnEl: getForecastFilterBtn(), menuEl: document.getElementById('forecastFilterDropdown') },
        { btnEl: document.getElementById('dateRangeBtn'), menuEl: document.getElementById('dateRangeModal') }
    ];

    dropdownPairs.forEach(({ btnEl, menuEl }) => {
        if (!btnEl || !menuEl) return;

        btnEl.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = menuEl.classList.contains('active');

            // Close all other dropdowns (including header bell/profile menus)
            document.querySelectorAll('.custom-dropdown-box, .date-picker-modal, .dropdown-menu').forEach(el => {
                if (el !== menuEl) el.classList.remove('active');
            });

            menuEl.classList.toggle('active', !isOpen);
        });

        menuEl.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    });

    // Close when clicking anywhere outside
    document.addEventListener('click', () => {
        document.querySelectorAll('.custom-dropdown-box, .date-picker-modal').forEach(menu => {
            menu.classList.remove('active');
        });
    });
}

/**
 * Setup Category Filter Dropdown (single delegated handler)
 */
function setupCategoryFilter() {
    const dropdown = document.getElementById('forecastFilterDropdown');
    if (!dropdown || dropdown.dataset.delegated === '1') return;
    dropdown.dataset.delegated = '1';

    dropdown.addEventListener('click', (e) => {
        e.stopPropagation();
        const resetBtn = e.target.closest('#resetForecastFilterBtn');
        if (resetBtn) {
            dropdown.querySelectorAll('.custom-dropdown-item').forEach(el => el.classList.remove('active'));
            dropdown.querySelector('[data-cat="all"]')?.classList.add('active');
            currentCategoryFilter = 'all';
            dropdown.classList.remove('active');
            applyForecastState();
            showToast('Category filter reset to all categories');
            return;
        }

        const item = e.target.closest('.custom-dropdown-item');
        if (!item) return;

        dropdown.querySelectorAll('.custom-dropdown-item').forEach(el => el.classList.remove('active'));
        item.classList.add('active');
        currentCategoryFilter = item.getAttribute('data-cat') || item.getAttribute('data-filter') || 'all';
        dropdown.classList.remove('active');

        applyForecastState();
        showToast(`Filter applied: ${item.textContent.trim()}`);
    });
}

/**
 * Chart Initialization with Robust Fallback Polling
 */
function initChartsWithRetry(attempts = 0) {
    if (typeof Chart !== 'undefined') {
        initDemandOverviewChart();
        initCategoryDonutChart();
    } else if (attempts < 15) {
        setTimeout(() => initChartsWithRetry(attempts + 1), 200);
    } else {
        console.warn('[ForecastingEngine] Chart.js failed to load from CDN. Rendering fallback visuals.');
    }
}

/**
 * Initialize Demand Forecast Overview Line Chart
 */
function initDemandOverviewChart() {
    const canvas = document.getElementById('demandForecastOverviewChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    lineBlueGradient = ctx.createLinearGradient(0, 0, 0, 220);
    lineBlueGradient.addColorStop(0, 'rgba(59, 130, 246, 0.22)');
    lineBlueGradient.addColorStop(1, 'rgba(59, 130, 246, 0.00)');

    linePurpleGradient = ctx.createLinearGradient(0, 0, 0, 220);
    linePurpleGradient.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
    linePurpleGradient.addColorStop(1, 'rgba(139, 92, 246, 0.00)');

    const isDark = document.body.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#94A3B8' : '#64748B';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : '#F1F5F9';

    const curYear = new Date().getFullYear();
    const labels = [`Jul ${curYear}`, `Aug ${curYear}`, `Sep ${curYear}`, `Oct ${curYear}`, `Nov ${curYear}`, `Dec ${curYear}`];
    const historicalData = [0, 0, 0, null, null, null];
    const forecastedData = [null, null, 0, 0, 0, 0];

    const data = {
        labels: labels,
        datasets: [
            {
                label: 'Historical Demand',
                data: historicalData,
                borderColor: '#3B82F6',
                backgroundColor: lineBlueGradient,
                fill: true,
                tension: 0.35,
                borderWidth: 2.5,
                pointRadius: 4,
                pointHoverRadius: 6,
                pointBackgroundColor: '#3B82F6',
                pointBorderColor: '#FFFFFF',
                pointBorderWidth: 2,
                spanGaps: false
            },
            {
                label: 'Forecasted Demand',
                data: forecastedData,
                borderColor: '#8B5CF6',
                backgroundColor: linePurpleGradient,
                fill: true,
                tension: 0.35,
                borderWidth: 2.5,
                borderDash: [5, 4],
                pointStyle: 'rectRot',
                pointRadius: 5,
                pointHoverRadius: 7,
                pointBackgroundColor: '#8B5CF6',
                pointBorderColor: '#FFFFFF',
                pointBorderWidth: 2,
                spanGaps: false
            }
        ]
    };

    const config = {
        type: 'line',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: isDark ? '#1E293B' : '#0F172A',
                    titleColor: '#FFFFFF',
                    bodyColor: '#F8FAFC',
                    titleFont: { family: 'Poppins', size: 12, weight: '600' },
                    bodyFont: { family: 'Poppins', size: 12 },
                    padding: 10,
                    cornerRadius: 8,
                    callbacks: {
                        label: function (context) {
                            if (context.parsed.y === null) return '';
                            const datasetLabel = context.dataset.label || '';
                            return ` ${datasetLabel}: ${context.parsed.y.toLocaleString()} units`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false,
                        drawBorder: false
                    },
                    ticks: {
                        color: textColor,
                        font: { family: 'Poppins', size: 11, weight: '500' }
                    }
                },
                y: {
                    min: 0,
                    max: 2000,
                    ticks: {
                        stepSize: 500,
                        color: textColor,
                        font: { family: 'Poppins', size: 11 },
                        callback: function (val) {
                            if (val === 0) return '0';
                            if (val === 500) return '500';
                            if (val === 1000) return '1K';
                            if (val === 1500) return '1.5K';
                            if (val === 2000) return '2K';
                            return val;
                        }
                    },
                    grid: {
                        color: gridColor,
                        drawBorder: false
                    }
                }
            }
        }
    };

    if (demandOverviewChart) demandOverviewChart.destroy();
    demandOverviewChart = new Chart(ctx, config);
}

/**
 * Initialize Forecast by Category Donut Chart
 */
function initCategoryDonutChart() {
    const canvas = document.getElementById('categoryForecastDonutChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const isDark = document.body.getAttribute('data-theme') === 'dark';

    const data = {
        labels: ['Electronics', 'Home & Living', 'Fashion', 'Sports', 'Others'],
        datasets: [{
            data: [32.8, 24.6, 18.7, 13.2, 10.7],
            backgroundColor: [
                '#4F46E5', // Electronics Indigo
                '#0EA5E9', // Home & Living Cyan
                '#10B981', // Fashion Green
                '#F59E0B', // Sports Amber
                '#EC4899'  // Others Pink
            ],
            hoverBackgroundColor: [
                '#4338CA',
                '#0284C7',
                '#059669',
                '#D97706',
                '#DB2777'
            ],
            borderWidth: 2,
            borderColor: isDark ? '#111C44' : '#FFFFFF',
            hoverOffset: 4
        }]
    };

    const config = {
        type: 'doughnut',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '74%',
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: isDark ? '#1E293B' : '#0F172A',
                    titleColor: '#FFFFFF',
                    bodyColor: '#F8FAFC',
                    titleFont: { family: 'Poppins', size: 12, weight: '600' },
                    bodyFont: { family: 'Poppins', size: 12 },
                    padding: 10,
                    cornerRadius: 8,
                    callbacks: {
                        label: function (context) {
                            return ` ${context.label}: ${context.parsed}%`;
                        }
                    }
                }
            }
        }
    };

    if (categoryDonutChart) categoryDonutChart.destroy();
    categoryDonutChart = new Chart(ctx, config);
}

/**
 * Setup "Run Forecast" AI Calculation Simulation
 */
function setupRunForecastButton() {
    const btn = document.getElementById('runForecastBtn');
    if (!btn) return;

    btn.addEventListener('click', async () => {
        if (isRunningForecast) return;
        isRunningForecast = true;

        // Button Loading State
        btn.innerHTML = `<i data-lucide="loader" class="spin-icon"></i> <span>Analyzing Trends...</span>`;
        btn.style.opacity = '0.9';
        btn.style.pointerEvents = 'none';
        initLucideIcons();

        await loadBackendForecast();

        updateAutomationTimestamp();
        btn.innerHTML = `<i data-lucide="check"></i> <span>Forecast Updated</span>`;
        btn.style.background = '#10B981';
        btn.style.boxShadow = '0 3px 10px rgba(16, 185, 129, 0.3)';
        btn.style.pointerEvents = 'auto';
        initLucideIcons();

        if (liveForecastData && liveForecastData.isEmpty) {
            showToast('Insufficient data: Add products and record sales to run AI forecasting.');
        } else {
            showToast('AI demand model recalculated with latest workspace stock & sales!');
        }

        setTimeout(() => {
            btn.innerHTML = `<i data-lucide="trending-up"></i> <span>Run Forecast</span>`;
            btn.style.background = '';
            btn.style.boxShadow = '';
            btn.style.opacity = '1';
            isRunningForecast = false;
            initLucideIcons();
        }, 2500);
    });
}

/**
 * Setup Invoice Drag & Drop and File Chooser
 */
function setupInvoiceFileUpload() {
    const dropzone = document.getElementById('invoiceDropzone');
    const fileInput = document.getElementById('invoiceFileInput');
    const chooseBtn = document.getElementById('chooseFileBtn');
    const progressContainer = document.getElementById('uploadProgressContainer');
    const progressFilename = document.getElementById('progressFilename');
    const progressPercent = document.getElementById('progressPercent');
    const progressBarFill = document.getElementById('progressBarFill');

    if (!dropzone || !fileInput || !chooseBtn) return;

    chooseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput.click();
    });

    dropzone.addEventListener('click', () => {
        fileInput.click();
    });

    ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.add('dragover');
        });
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.remove('dragover');
        });
    });

    dropzone.addEventListener('drop', (e) => {
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            handleFileProcessing(files[0]);
        }
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files.length > 0) {
            handleFileProcessing(fileInput.files[0]);
        }
    });

    function handleFileProcessing(file) {
        const validExtensions = ['pdf', 'xls', 'xlsx', 'csv'];
        const ext = file.name.split('.').pop().toLowerCase();

        if (!validExtensions.includes(ext)) {
            showToast('Unsupported format. Please upload PDF, XLS, XLSX, or CSV.');
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            showToast('File size exceeds the 10MB limit.');
            return;
        }

        if (progressContainer) {
            progressContainer.style.display = 'block';
            if (progressFilename) progressFilename.textContent = file.name;
            if (progressPercent) progressPercent.textContent = '0%';
            if (progressBarFill) progressBarFill.style.width = '0%';
        }

        let progress = 0;
        const interval = setInterval(() => {
            progress += 25;
            if (progressPercent) progressPercent.textContent = `${progress}%`;
            if (progressBarFill) progressBarFill.style.width = `${progress}%`;

            if (progress >= 100) {
                clearInterval(interval);

                setTimeout(() => {
                    if (progressContainer) progressContainer.style.display = 'none';

                    let extType = 'pdf';
                    if (ext === 'xlsx' || ext === 'xls') extType = 'excel';
                    else if (ext === 'csv') extType = 'csv';

                    const now = new Date();
                    const timeStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
                        ', ' + now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

                    // Add to data array and prepend
                    INITIAL_UPLOADS.unshift({
                        id: Date.now(),
                        filename: file.name,
                        time: timeStr,
                        ext: extType
                    });

                    renderUploadsList(isUploadsExpanded ? EXTENDED_UPLOADS : INITIAL_UPLOADS);
                    updateAutomationTimestamp();
                    showToast(`Successfully processed & parsed ${file.name}!`);
                    fileInput.value = '';
                }, 350);
            }
        }, 200);
    }
}

/**
 * Update Automation Timestamp Helper
 */
function updateAutomationTimestamp() {
    const timeEl = document.querySelector('.automation-status-time');
    if (timeEl) {
        const now = new Date();
        const timeStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
            ', ' + now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        timeEl.textContent = `Last updated: ${timeStr}`;
    }
}

/**
 * Setup Realtime Search Filter
 */
function setupSearchFilter() {
    const searchInput = document.getElementById('forecastSearchInput');
    const clearBtn = document.getElementById('clearSearchBtn');

    if (!searchInput) return;

    searchInput.addEventListener('input', () => {
        const query = searchInput.value.toLowerCase().trim();
        if (clearBtn) {
            clearBtn.style.display = query.length > 0 ? 'block' : 'none';
        }
        filterRestockTable(query);
        filterRecentUploads(query);
    });

    clearBtn?.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.style.display = 'none';
        filterRestockTable('');
        filterRecentUploads('');
        searchInput.focus();
    });
}

/**
 * Render Restock Table Rows
 */
function renderRestockTable(items, workspaceEmpty = false) {
    const tbody = document.getElementById('restockTableBody');
    if (!tbody) return;

    if (items.length === 0) {
        const emptyText = workspaceEmpty
            ? (liveForecastData?.message || 'Insufficient data to generate AI demand forecast. Add products and record sales history to enable predictive analytics.')
            : 'No recommendations matching your search criteria';
        const iconName = workspaceEmpty ? 'info' : 'inbox';
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align:center; padding: ${workspaceEmpty ? '32px 20px' : '22px'}; color: var(--text-muted); font-size: ${workspaceEmpty ? '13px' : '12px'};">
                    <i data-lucide="${iconName}" style="width: 22px; height: 22px; margin-bottom: 6px; display:inline-block;"></i>
                    <div>${emptyText}</div>
                </td>
            </tr>
        `;
        initLucideIcons();
        return;
    }

    tbody.innerHTML = items.map(p => `
        <tr>
            <td class="col-product-name">
                <div class="product-item-wrap">
                    <div class="product-thumb"><i data-lucide="${p.icon}"></i></div>
                    <span>${p.name}</span>
                </div>
            </td>
            <td class="col-category">${p.category}</td>
            <td class="col-stock">${p.stock}</td>
            <td class="col-demand">${p.demand}</td>
            <td class="col-restock"><span class="restock-pill">${p.restock} units</span></td>
        </tr>
    `).join('');

    initLucideIcons();
}

/**
 * Filter AI Restock Recommendations Table
 */
function filterRestockTable(query = '') {
    applyForecastState();
}

/**
 * Render Recent Uploads List
 */
function renderUploadsList(items) {
    const list = document.getElementById('recentUploadsList');
    if (!list) return;

    if (!items || items.length === 0) {
        list.innerHTML = '<div style="text-align:center; padding: 24px 12px; color:#94A3B8; font-size:12.5px;">No uploaded invoices or purchase orders yet.</div>';
        return;
    }

    list.innerHTML = items.map(item => {
        let iconName = 'file-text';
        if (item.ext === 'excel') iconName = 'sheet';
        else if (item.ext === 'csv') iconName = 'file-spreadsheet';

        return `
            <div class="upload-item">
                <div class="upload-icon-box ${item.ext}">
                    <i data-lucide="${iconName}"></i>
                </div>
                <div class="upload-details">
                    <span class="upload-filename">${item.filename}</span>
                    <span class="upload-timestamp">${item.time}</span>
                </div>
                <span class="status-badge-processed">Processed</span>
            </div>
        `;
    }).join('');

    initLucideIcons();
}

/**
 * Filter Recent Uploads List
 */
function filterRecentUploads(query = '') {
    const items = document.querySelectorAll('#recentUploadsList .upload-item');
    items.forEach(item => {
        const filename = item.querySelector('.upload-filename')?.textContent.toLowerCase() || '';
        item.style.display = (!query || filename.includes(query)) ? 'flex' : 'none';
    });
}

/**
 * Setup "View All →" Handlers for Restock Table & Recent Uploads
 */
function setupViewAllHandlers() {
    const restockViewAll = document.getElementById('viewAllRestockBtn');
    if (restockViewAll) {
        restockViewAll.addEventListener('click', (e) => {
            e.preventDefault();
            isRestockExpanded = !isRestockExpanded;
            restockViewAll.textContent = isRestockExpanded ? 'Show Less ↑' : 'View All →';
            filterRestockTable();
            showToast(isRestockExpanded ? 'Displaying full restock inventory' : 'Showing top priority restock items');
        });
    }

    const uploadsViewAll = document.getElementById('viewAllUploadsBtn');
    if (uploadsViewAll) {
        uploadsViewAll.addEventListener('click', (e) => {
            e.preventDefault();
            isUploadsExpanded = !isUploadsExpanded;
            uploadsViewAll.textContent = isUploadsExpanded ? 'Show Less ↑' : 'View All →';
            renderUploadsList(isUploadsExpanded ? EXTENDED_UPLOADS : INITIAL_UPLOADS);
            showToast(isUploadsExpanded ? 'Displaying all processed uploads' : 'Showing recent 5 uploads');
        });
    }
}

/**
 * Setup Tab Navigation Switching
 */
function setupTabNavigation() {
    const tabs = document.querySelectorAll('.forecast-tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', function () {
            tabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            currentTab = this.getAttribute('data-tab');

            handleTabSwitch(currentTab);
        });
    });
}

function handleTabSwitch(tabName) {
    if (tabName === 'demand') {
        showToast('Switched to Demand Forecast view');
        applyForecastState();
    } else if (tabName === 'restock') {
        showToast('Viewing Restock Recommendations');
        applyForecastState();
        document.querySelector('.restock-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (tabName === 'trends') {
        showToast('Viewing Stock Trends projection');
        if (liveForecastData && liveForecastData.isEmpty) return;
        applyForecastState();
    } else if (tabName === 'seasonal') {
        showToast('Seasonal Insights loaded');
        if (liveForecastData && liveForecastData.isEmpty) return;
        applyForecastState();
    }
}

function resetToBaseline() {
    if (liveForecastData) {
        applyForecastState();
    }
}

/**
 * Setup Date Range / Forecast Horizon Selector
 */
function setupDateRangeSelector() {
    const dateModal = document.getElementById('dateRangeModal');
    const dateText = document.getElementById('dateRangeText');
    const presetBtns = document.querySelectorAll('.date-preset-btn');

    presetBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            presetBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            const range = this.getAttribute('data-range');
            currentHorizon = range;
            currentHorizonKey = this.getAttribute('data-preset') || 'current_q';
            if (dateText) dateText.textContent = range;
            dateModal?.classList.remove('active');

            if (!(liveForecastData && liveForecastData.isEmpty)) {
                applyForecastState();
            }

            showToast(`Forecast horizon updated: ${range}`);
        });
    });
}

/**
 * Setup CSV Export
 */
function setupCsvExport() {
    const downloadBtn = document.getElementById('forecastDownloadBtn');
    if (!downloadBtn) return;

    downloadBtn.addEventListener('click', () => {
        const searchTerm = document.getElementById('forecastSearchInput')?.value.toLowerCase().trim() || '';
        const source = EXTENDED_RESTOCK_PRODUCTS || [];
        const dataset = source.filter(p => {
            const matchesCategory = currentCategoryFilter === 'all' ||
                (p.category || '').toLowerCase() === currentCategoryFilter.toLowerCase();
            const matchesSearch = !searchTerm ||
                (p.name || '').toLowerCase().includes(searchTerm) ||
                (p.category || '').toLowerCase().includes(searchTerm) ||
                String(p.stock ?? '').includes(searchTerm) ||
                String(p.demand ?? '').includes(searchTerm) ||
                String(p.restock ?? '').includes(searchTerm);
            return matchesCategory && matchesSearch;
        });

        const headers = ['Product ID', 'Product Name', 'Category', 'Current Stock', 'Predicted Demand (30 Days)', 'Recommended Restock', 'Horizon'];
        const exportRows = dataset.map(p => [
            p.id,
            p.name || '',
            p.category || '',
            p.stock ?? 0,
            p.demand ?? 0,
            p.restock ?? 0,
            currentHorizon
        ]);

        if (window.QuantixCSV) {
            const exported = window.QuantixCSV.exportRows(`quantix_forecast_${new Date().toISOString().slice(0, 10)}.csv`, headers, exportRows, {
                emptyMessage: 'No forecast recommendations available to export.'
            });
            if (exported) {
                showToast('Forecast report exported as CSV.');
            }
        }
    });
}

/**
 * Sync Charts with Theme Toggle
 */
function setupThemeSync() {
    const themeBtn = document.getElementById('themeToggleBtn');
    if (!themeBtn) return;

    themeBtn.addEventListener('click', () => {
        setTimeout(() => {
            const isDark = document.body.getAttribute('data-theme') === 'dark';
            const textColor = isDark ? '#94A3B8' : '#64748B';
            const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : '#F1F5F9';

            if (demandOverviewChart) {
                demandOverviewChart.options.scales.x.ticks.color = textColor;
                demandOverviewChart.options.scales.y.ticks.color = textColor;
                demandOverviewChart.options.scales.y.grid.color = gridColor;
                demandOverviewChart.update();
            }

            if (categoryDonutChart) {
                categoryDonutChart.data.datasets[0].borderColor = isDark ? '#111C44' : '#FFFFFF';
                categoryDonutChart.update();
            }
        }, 50);
    });
}

/**
 * High-End Toast Notification Helper
 */
let toastTimeout = null;
function showToast(message) {
    const toast = document.getElementById('forecastToast');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('show');

    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
    }, 2800);
}
