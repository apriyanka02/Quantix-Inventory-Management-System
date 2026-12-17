document.addEventListener('DOMContentLoaded', () => {
    // Initialize Lucide icons
    lucide.createIcons();



    // Search Box
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', function () {
            const q = searchInput.value.trim().toLowerCase();
            document.querySelectorAll('.row-2 .data-table tbody tr, .row-3 .data-table tbody tr').forEach(row => {
                if (row.cells && row.cells.length > 1) {
                    row.style.display = (!q || row.textContent.toLowerCase().includes(q)) ? '' : 'none';
                }
            });
            document.querySelectorAll('.activity-list .activity-item').forEach(item => {
                item.style.display = (!q || item.textContent.toLowerCase().includes(q)) ? '' : 'none';
            });
        });
        searchInput.addEventListener('keypress', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const q = searchInput.value.trim();
                if (q) {
                    window.location.href = `products.html?search=${encodeURIComponent(q)}`;
                }
            }
        });
    }

    // Wire KPI card navigation & View All links
    const kpiTargets = ['products.html', 'sales.html', 'inventory.html', 'reports.html'];
    document.querySelectorAll('.row-1 .card').forEach((card, idx) => {
        if (kpiTargets[idx]) {
            card.style.cursor = 'pointer';
            card.addEventListener('click', () => {
                window.location.href = kpiTargets[idx];
            });
        }
    });

    document.querySelectorAll('.card .view-all').forEach(link => {
        const title = link.closest('.card')?.querySelector('.card-title')?.textContent?.trim() || '';
        const routeMap = {
            'Low Stock Alerts': 'stock.html',
            'Top Selling Products': 'reports.html',
            'Recent Sales': 'sales.html',
            'AI Demand Forecast': 'forecasting.html'
        };
        if (routeMap[title]) {
            link.setAttribute('href', routeMap[title]);
        }
    });

    // Profile Dropdown
    const profileBtn = document.getElementById('navProfileBtn');
    const profileMenu = document.getElementById('profileDropdownMenu');
    if (profileBtn && profileMenu) {
        profileBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            document.querySelectorAll('.dropdown-options, #notificationMenu').forEach(menu => menu.style.display = 'none');
            profileMenu.style.display = profileMenu.style.display === 'block' ? 'none' : 'block';
        });
    }

    // Notification Dropdown
    const notifBtn = document.getElementById('notificationBtn');
    const notifMenu = document.getElementById('notificationMenu');
    if (notifBtn && notifMenu) {
        notifBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            document.querySelectorAll('.dropdown-options, #profileDropdownMenu').forEach(menu => menu.style.display = 'none');
            notifMenu.style.display = notifMenu.style.display === 'block' ? 'none' : 'block';
        });

        // Prevent closing when clicking inside notification menu
        notifMenu.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    }

    // Close dropdowns on outside click
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.dropdown-select')) {
            document.querySelectorAll('.dropdown-options').forEach(menu => menu.style.display = 'none');
        }
        if (!e.target.closest('#navProfileBtn')) {
            if (profileMenu) profileMenu.style.display = 'none';
        }
        if (!e.target.closest('#notificationBtn')) {
            if (notifMenu) notifMenu.style.display = 'none';
        }
    });

    // Active menu fix
    const currentPage = window.location.pathname.split("/").pop() || 'dashboard.html';
    const menuItems = document.querySelectorAll('.sidebar-menu .menu-item');
    menuItems.forEach(item => {
        item.classList.remove('active');
        const onclickAttr = item.getAttribute('onclick');
        if (onclickAttr && onclickAttr.includes(currentPage)) {
            item.classList.add('active');
        }
    });

    // Mobile toggle
    const mobileToggle = document.querySelector('.hamburger-btn');
    const sidebar = document.querySelector('.sidebar');
    if (mobileToggle && sidebar) {
        mobileToggle.addEventListener('click', () => {
            if (sidebar.style.display === 'flex') {
                sidebar.style.display = 'none';
            } else {
                sidebar.style.display = 'flex';
                sidebar.style.position = 'absolute';
                sidebar.style.zIndex = '1000';
            }
        });
    }

    // Initialize Charts
    initCharts();

    // Fetch live dashboard data for current account (Customer empty state vs Demo)
    fetchDashboardData();

    // Header filter focus & highlight
    document.getElementById('headerFilterBtn')?.addEventListener('click', () => {
        const searchBox = document.getElementById('searchInput');
        const targetSection = document.querySelector('.row-2') || document.querySelector('.row-1');
        if (targetSection) {
            targetSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        if (searchBox) {
            searchBox.focus();
            searchBox.style.boxShadow = '0 0 0 3px rgba(91, 95, 248, 0.25)';
            setTimeout(() => { searchBox.style.boxShadow = ''; }, 700);
        }
    });

    // Dashboard CSV Download
    document.getElementById('downloadBtn')?.addEventListener('click', () => {
        const data = window.latestDashboardData;
        if (!data || data.isEmpty) {
            if (window.QuantixCSV) {
                window.QuantixCSV.exportRows('dashboard_summary.csv', ['Section', 'Item', 'Metric / Stock', 'Value / Status'], [], {
                    emptyMessage: 'No dashboard data available to export.'
                });
            }
            return;
        }
        const stats = data.stats || {};
        const headers = ['Section', 'Item', 'Metric / Stock', 'Value / Status'];
        const exportRows = [
            ['KPI', 'Total Products', '', stats.totalProducts ?? 0],
            ['KPI', 'Total Sales', '', stats.totalSales ?? '₹ 0'],
            ['KPI', 'Total Revenue', '', stats.totalRevenue ?? '₹ 0'],
            ['KPI', 'Total Profit', '', stats.totalProfit ?? '₹ 0'],
            ['KPI', 'Low Stock Alerts', '', data.lowStockCount ?? 0]
        ];
        (data.lowStockAlerts || []).forEach(a => {
            exportRows.push(['Low Stock Alert', a.product || '', String(a.stock ?? 0), `Threshold: ${a.threshold ?? 0}`]);
        });
        (data.recentSales || []).forEach(s => {
            exportRows.push(['Recent Sale', s.product || '', s.date || '', `${s.amount || ''} (${s.status || ''})`]);
        });
        if (window.QuantixCSV) {
            window.QuantixCSV.exportRows(`dashboard_summary_${new Date().toISOString().slice(0, 10)}.csv`, headers, exportRows, {
                emptyMessage: 'No dashboard data available to export.'
            });
        }
    });
});

function initCharts() {
    window.dashboardChartData = { labels: [], sales: [], profits: [] };

    // Sales Overview (Mixed Chart: Smooth Area + Faint Bars)
    const ctxLine = document.getElementById('salesOverviewChart');
    if (ctxLine) {
        window.salesChart = new Chart(ctxLine.getContext('2d'), {
            type: 'line',
            data: {
                labels: ['No Data'],
                datasets: [
                    {
                        type: 'line',
                        label: 'Sales Line',
                        data: [0],
                        borderColor: '#3b82f6',
                        borderWidth: 3,
                        tension: 0,
                        fill: false,
                        pointBackgroundColor: '#ffffff',
                        pointBorderColor: '#3b82f6',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 6,
                        order: 1
                    },
                    {
                        type: 'bar',
                        label: 'Sales Bars',
                        data: [0],
                        backgroundColor: 'rgba(59, 130, 246, 0.22)',
                        borderRadius: { topLeft: 4, topRight: 4 },
                        barPercentage: 0.35,
                        order: 2
                    },
                    {
                        type: 'line',
                        label: 'Sales Fill',
                        data: [0],
                        backgroundColor: 'rgba(59, 130, 246, 0.08)',
                        borderWidth: 0,
                        tension: 0,
                        fill: true,
                        pointRadius: 0,
                        pointHoverRadius: 0,
                        order: 3
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: { top: 10 } },
                plugins: { legend: { display: false } },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { borderDash: [2, 4], color: '#edf0f5' },
                        ticks: {
                            font: { family: "'Poppins', sans-serif" },
                            callback: function (value) {
                                if (value === 0) return '0';
                                return (value / 1000).toFixed(1) + 'k';
                            }
                        }
                    },
                    x: {
                        grid: { display: false },
                        ticks: {
                            font: { family: "'Poppins', sans-serif" },
                            maxRotation: 0,
                            autoSkip: true
                        }
                    }
                }
            }
        });
    }

    // Revenue vs Profit (Bar Chart)
    const ctxBar = document.getElementById('revenueProfitChart');
    if (ctxBar) {
        window.revenueChart = new Chart(ctxBar.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['No Data'],
                datasets: [
                    {
                        label: 'Revenue',
                        data: [0],
                        backgroundColor: '#38bdf8',
                        borderRadius: 4,
                        barPercentage: 1.0,
                        categoryPercentage: 0.7
                    },
                    {
                        label: 'Profit',
                        data: [0],
                        backgroundColor: '#6f5eff',
                        borderRadius: 4,
                        barPercentage: 1.0,
                        categoryPercentage: 0.7
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: { top: 10 } },
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { borderDash: [2, 4], color: '#edf0f5' },
                        ticks: {
                            font: { family: "'Poppins', sans-serif" },
                            callback: function (value) {
                                if (value === 0) return '0.00';
                                return (value / 1000).toFixed(1) + 'k';
                            }
                        }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { font: { family: "'Poppins', sans-serif" } }
                    }
                }
            }
        });
    }

    // Top Selling Products (Donut Chart)
    const ctxDonut = document.getElementById('topSellingChart');
    if (ctxDonut) {
        window.topSellingChart = new Chart(ctxDonut.getContext('2d'), {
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
                plugins: {
                    legend: { display: false }
                },
                cutout: '70%'
            }
        });
    }
}

// Global functions for dropdowns
window.toggleDropdown = function (el) {
    const options = el.querySelector('.dropdown-options');
    // Hide others
    document.querySelectorAll('.dropdown-options, #notificationMenu, #profileDropdownMenu').forEach(menu => {
        if (menu !== options) menu.style.display = 'none';
    });
    options.style.display = options.style.display === 'block' ? 'none' : 'block';
};

window.selectOption = function (el, event) {
    event.stopPropagation();
    const parent = el.closest('.dropdown-select');
    const selectedText = parent.querySelector('.dropdown-selected-text');
    const optionText = el.textContent.trim();
    selectedText.textContent = optionText;
    el.closest('.dropdown-options').style.display = 'none';

    const card = el.closest('.card');
    const cardTitle = card.querySelector('.card-title').textContent.trim();
    const series = window.dashboardChartData || { labels: [], sales: [], profits: [] };
    const hasData = Array.isArray(series.labels) && series.labels.length > 0;

    if (cardTitle === 'Sales Overview' && window.salesChart) {
        if (!hasData) {
            window.salesChart.data.labels = ['No Data'];
            window.salesChart.data.datasets.forEach(ds => ds.data = [0]);
            window.salesChart.update();
            return;
        }
        const limitMap = { 'Today': 2, 'Yesterday': 2, 'This Week': 5, 'This Month': series.labels.length, 'This Year': series.labels.length };
        const count = limitMap[optionText] || series.labels.length;
        const labels = series.labels.slice(-count);
        const vals = series.sales.slice(-count);
        window.salesChart.data.labels = labels;
        window.salesChart.data.datasets.forEach(ds => ds.data = vals);
        window.salesChart.update();
    } else if (cardTitle === 'Revenue vs Profit' && window.revenueChart) {
        if (!hasData) {
            window.revenueChart.data.labels = ['No Data'];
            window.revenueChart.data.datasets[0].data = [0];
            window.revenueChart.data.datasets[1].data = [0];
            window.revenueChart.update();
            return;
        }
        const limitMap = { 'Today': 2, 'Yesterday': 2, 'This Week': 5, 'This Month': series.labels.length, 'This Year': series.labels.length };
        const count = limitMap[optionText] || series.labels.length;
        window.revenueChart.data.labels = series.labels.slice(-count);
        window.revenueChart.data.datasets[0].data = series.sales.slice(-count);
        window.revenueChart.data.datasets[1].data = series.profits.slice(-count);
        window.revenueChart.update();
    }
};

async function fetchDashboardData() {
    try {
        const res = await fetch('/api/dashboard/all');
        if (!res.ok) return;
        const data = await res.json();
        window.latestDashboardData = data;

        const badgeEl = document.querySelector('.row-2 .badge-circle');
        if (badgeEl) {
            badgeEl.textContent = data.lowStockCount ?? (data.lowStockAlerts ? data.lowStockAlerts.length : 0);
        }

        window.dashboardChartData = data.chartSeries || { labels: [], sales: [], profits: [] };
        const hasSalesSeries = window.dashboardChartData.labels && window.dashboardChartData.labels.length > 0;

        if (window.salesChart) {
            window.salesChart.data.labels = hasSalesSeries ? window.dashboardChartData.labels : ['No Data'];
            const salesVals = hasSalesSeries ? window.dashboardChartData.sales : [0];
            window.salesChart.data.datasets.forEach(ds => ds.data = salesVals);
            window.salesChart.update();
        }
        if (window.revenueChart) {
            window.revenueChart.data.labels = hasSalesSeries ? window.dashboardChartData.labels : ['No Data'];
            window.revenueChart.data.datasets[0].data = hasSalesSeries ? window.dashboardChartData.sales : [0];
            window.revenueChart.data.datasets[1].data = hasSalesSeries ? window.dashboardChartData.profits : [0];
            window.revenueChart.update();
        }

        const donutColors = ['#3b82f6', '#ffce20', '#ee5d50', '#05cd99', '#38bdf8'];
        const dotClasses = ['color-blue', 'color-gold', 'color-red', 'color-green', 'color-lightblue'];
        const topList = Array.isArray(data.topProducts) ? data.topProducts : [];
        const donutVal = document.querySelector('.donut-value');
        const donutLegend = document.querySelector('.donut-legend');

        if (donutVal) {
            donutVal.textContent = data.topProductsTotal ?? 0;
        }
        if (window.topSellingChart) {
            if (topList.length === 0 || (data.topProductsTotal ?? 0) === 0) {
                window.topSellingChart.data.labels = ['No Data'];
                window.topSellingChart.data.datasets[0].data = [1];
                window.topSellingChart.data.datasets[0].backgroundColor = ['#e2e8f0'];
            } else {
                window.topSellingChart.data.labels = topList.map(t => t.name);
                window.topSellingChart.data.datasets[0].data = topList.map(t => t.value);
                window.topSellingChart.data.datasets[0].backgroundColor = topList.map((_, i) => donutColors[i % donutColors.length]);
            }
            window.topSellingChart.update();
        }
        if (donutLegend) {
            if (topList.length === 0) {
                donutLegend.innerHTML = '<div style="color:#64748B; font-size:13px; padding:12px;">No sales or product stock data available.</div>';
            } else {
                donutLegend.innerHTML = topList.map((t, i) => `
                    <div class="legend-item"><span class="dot ${dotClasses[i % dotClasses.length]}"></span><span class="name">${t.name}</span><span class="val">${t.value} (${t.percent}%)</span></div>
                `).join('');
            }
        }

        if (data && data.isEmpty) {
            // Update KPI Cards
            const statValues = document.querySelectorAll('.row-1 .stat-value');
            if (statValues.length >= 4) {
                statValues[0].textContent = '0';
                statValues[1].textContent = '₹ 0';
                statValues[2].textContent = '₹ 0';
                statValues[3].textContent = '₹ 0';
            }
            const statTrends = document.querySelectorAll('.row-1 .stat-trend');
            statTrends.forEach(trend => {
                trend.className = 'stat-trend';
                trend.innerHTML = '<span class="trend-text" style="color:#94A3B8;">No activity yet</span>';
            });

            // Clear low stock table
            const lowStockTbody = document.querySelector('.row-2 .data-table tbody');
            if (lowStockTbody) {
                lowStockTbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: #64748B; padding: 24px; font-size: 13px;">No low stock alerts. Your inventory is currently empty.</td></tr>';
            }

            // Clear recent sales
            const activityList = document.querySelector('.activity-list') || document.querySelector('.recent-activity-list');
            if (activityList) {
                activityList.innerHTML = '<div style="text-align: center; color: #64748B; padding: 24px; font-size: 13px;">No sales transactions recorded yet.</div>';
            }

            // Clear AI forecast
            const dataTables = document.querySelectorAll('.data-table tbody');
            if (dataTables.length > 1) {
                dataTables[1].innerHTML = '<tr><td colspan="4" style="text-align: center; color: #64748B; padding: 24px; font-size: 13px;">No forecast available. Add products to generate predictions.</td></tr>';
            }

            // Insert onboarding guidance banner above row-1 KPI cards
            const kpiRow = document.querySelector('.row-1');
            if (kpiRow && !document.getElementById('customerOnboardingBanner')) {
                const onboardingHtml = `
                <div id="customerOnboardingBanner" class="card" style="background: linear-gradient(135deg, #EEF2FF 0%, #FAF5FF 100%); border: 1px solid #C7D2FE; margin-bottom: 24px; padding: 22px 26px; border-radius: 14px;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; flex-wrap: wrap;">
                        <div>
                            <h3 style="font-size: 17px; font-weight: 700; color: #1E1B4B; margin-bottom: 4px;">${data.onboarding?.welcomeTitle || 'Welcome to Quantix!'}</h3>
                            <p style="font-size: 13px; color: #4338CA; line-height: 1.5; margin-bottom: 14px;">${data.onboarding?.message || 'Your inventory is currently empty. Get started by adding your first product to track stock levels, warehouses, and sales in real time.'}</p>
                            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                                <a href="products.html" class="primary-btn" style="height: 36px; padding: 0 14px; font-size: 12.5px; border-radius: 8px; display: inline-flex; align-items: center; gap: 6px; text-decoration: none;">
                                    <i data-lucide="plus"></i> Add First Product
                                </a>
                                <a href="warehouses.html" class="icon-btn outline" style="height: 36px; padding: 0 14px; width: auto; font-size: 12.5px; border-radius: 8px; display: inline-flex; align-items: center; gap: 6px; text-decoration: none;">
                                    <i data-lucide="home"></i> Set Up Warehouse
                                </a>
                            </div>
                        </div>
                    </div>
                </div>`;
                kpiRow.insertAdjacentHTML('beforebegin', onboardingHtml);
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        } else if (data && data.stats) {
            const statValues = document.querySelectorAll('.row-1 .stat-value');
            if (statValues.length >= 4) {
                if (data.stats.totalProducts !== undefined) statValues[0].textContent = data.stats.totalProducts;
                if (data.stats.totalSales !== undefined) statValues[1].textContent = data.stats.totalSales;
                if (data.stats.totalRevenue !== undefined) statValues[2].textContent = data.stats.totalRevenue;
                if (data.stats.totalProfit !== undefined) statValues[3].textContent = data.stats.totalProfit;
            }
            const statTrends = document.querySelectorAll('.row-1 .stat-trend');
            statTrends.forEach(trend => {
                trend.className = 'stat-trend trend-up';
                trend.innerHTML = '<span class="trend-text">Live workspace records</span>';
            });

            const lowStockTbody = document.querySelector('.row-2 .data-table tbody');
            if (lowStockTbody) {
                const alerts = Array.isArray(data.lowStockAlerts) ? data.lowStockAlerts : [];
                if (alerts.length === 0) {
                    lowStockTbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: #64748B; padding: 24px; font-size: 13px;">No low stock items. All inventory is healthy.</td></tr>';
                } else {
                    lowStockTbody.innerHTML = alerts.map(item => `
                        <tr>
                            <td>
                                <div class="product-cell">
                                    <div class="prod-img"><i data-lucide="package"></i></div>
                                    ${item.product}
                                </div>
                            </td>
                            <td class="text-danger font-semibold">${item.stock}</td>
                            <td>${item.threshold}</td>
                        </tr>
                    `).join('');
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
            }

            const activityList = document.querySelector('.activity-list') || document.querySelector('.recent-activity-list');
            if (activityList) {
                const sales = Array.isArray(data.recentSales) ? data.recentSales : [];
                if (sales.length === 0) {
                    activityList.innerHTML = '<div style="text-align: center; color: #64748B; padding: 24px; font-size: 13px;">No sales transactions recorded yet.</div>';
                } else {
                    activityList.innerHTML = sales.map(item => `
                        <div class="activity-item">
                            <div class="activity-left">
                                <div class="prod-img"><i data-lucide="shopping-bag"></i></div>
                                <div>
                                    <h4 class="act-title">${item.product}</h4>
                                    <p class="act-time">${item.date}</p>
                                </div>
                            </div>
                            <div class="activity-right">
                                <h4 class="act-amount">${item.amount}</h4>
                                <span class="pill pill-green">${item.status}</span>
                            </div>
                        </div>
                    `).join('');
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
            }

            const dataTables = document.querySelectorAll('.data-table tbody');
            if (dataTables.length > 1) {
                const forecasts = Array.isArray(data.aiForecast) ? data.aiForecast : [];
                if (forecasts.length === 0) {
                    dataTables[1].innerHTML = '<tr><td colspan="4" style="text-align: center; color: #64748B; padding: 24px; font-size: 13px;">No reorder recommendations right now.</td></tr>';
                } else {
                    dataTables[1].innerHTML = forecasts.map(f => `
                        <tr>
                            <td class="font-medium">${f.product}</td>
                            <td>${f.stock}</td>
                            <td>${f.forecast}</td>
                            <td><button class="btn-order" onclick="window.location.href='purchase-orders.html'">Order ${f.order}</button></td>
                        </tr>
                    `).join('');
                }
            }
        }
    } catch (err) {
        console.error('Failed to load dashboard data:', err);
    }
}
