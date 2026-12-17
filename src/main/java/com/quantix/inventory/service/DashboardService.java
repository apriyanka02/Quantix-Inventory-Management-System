package com.quantix.inventory.service;

import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.SaleTransaction;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.SaleRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final ProductRepository productRepository;
    private final SaleRepository saleRepository;
    private final CurrentUserService currentUserService;

    public Map<String, Object> getDashboardData() {
        User currentUser = currentUserService.getCurrentUser();
        if (currentUser == null) {
            return buildEmptyDashboard(null);
        }

        List<Product> products = productRepository.findByUser(currentUser);
        List<SaleTransaction> sales = saleRepository.findByUser(currentUser);

        if (products.isEmpty() && sales.isEmpty()) {
            return buildEmptyDashboard(currentUser);
        }

        long totalProds = products.size();
        double totalStockVal = products.stream()
                .mapToDouble(p -> (p.getBuyPrice() != null ? p.getBuyPrice() : 0.0) * (p.getQuantity() != null ? p.getQuantity() : 0))
                .sum();
        double totalSalesVal = sales.stream()
                .mapToDouble(s -> s.getTotalAmount() != null ? s.getTotalAmount() : 0.0)
                .sum();

        Map<String, Product> productsByName = new HashMap<>();
        for (Product p : products) {
            if (p.getName() != null) {
                productsByName.put(p.getName().trim().toLowerCase(), p);
            }
        }

        double totalProfitVal = sales.stream().mapToDouble(s -> {
            double amt = s.getTotalAmount() != null ? s.getTotalAmount() : 0.0;
            if (s.getProductName() != null) {
                Product matched = productsByName.get(s.getProductName().trim().toLowerCase());
                if (matched != null && matched.getSellPrice() != null && matched.getBuyPrice() != null) {
                    int qty = s.getQuantity() != null ? s.getQuantity() : 1;
                    double unitMargin = Math.max(0.0, matched.getSellPrice() - matched.getBuyPrice());
                    return unitMargin * qty;
                }
            }
            return amt * 0.25;
        }).sum();

        List<Map<String, Object>> lowStockAlerts = products.stream()
                .filter(ProductService::isActive)
                .filter(p -> p.getQuantity() != null && p.getThreshold() != null && p.getQuantity() <= p.getThreshold())
                .sorted(Comparator.comparingInt(p -> p.getQuantity() != null ? p.getQuantity() : 0))
                .map(p -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("product", p.getName());
                    m.put("stock", p.getQuantity());
                    m.put("threshold", p.getThreshold());
                    return m;
                })
                .toList();

        List<Map<String, Object>> recentSalesList = sales.stream()
                .sorted(Comparator.comparing(SaleTransaction::getId).reversed())
                .limit(5)
                .map(s -> {
                    Map<String, Object> map = new HashMap<>();
                    map.put("product", s.getProductName() != null ? s.getProductName() : s.getCustomerName());
                    map.put("date", s.getSaleDate() != null ? s.getSaleDate() : "");
                    map.put("amount", String.format("₹ %,.0f", s.getTotalAmount() != null ? s.getTotalAmount() : 0.0));
                    map.put("status", s.getPaymentStatus() != null ? s.getPaymentStatus() : "Completed");
                    return map;
                })
                .toList();

        // Top products for donut chart (by sold qty if sales exist, else by stock qty)
        Map<String, Integer> salesQtyByProduct = new HashMap<>();
        for (SaleTransaction s : sales) {
            if (s.getProductName() != null && !s.getProductName().isBlank()) {
                int q = s.getQuantity() != null ? s.getQuantity() : 1;
                salesQtyByProduct.merge(s.getProductName(), q, Integer::sum);
            }
        }
        List<Product> rankedProducts = new ArrayList<>(products);
        rankedProducts.sort((a, b) -> {
            int scoreA = salesQtyByProduct.getOrDefault(a.getName(), 0) > 0
                    ? salesQtyByProduct.getOrDefault(a.getName(), 0)
                    : (a.getQuantity() != null ? a.getQuantity() : 0);
            int scoreB = salesQtyByProduct.getOrDefault(b.getName(), 0) > 0
                    ? salesQtyByProduct.getOrDefault(b.getName(), 0)
                    : (b.getQuantity() != null ? b.getQuantity() : 0);
            return Integer.compare(scoreB, scoreA);
        });

        List<Map<String, Object>> topProducts = new ArrayList<>();
        int totalUnitSum = 0;
        for (Product p : rankedProducts) {
            int units = !salesQtyByProduct.isEmpty()
                    ? salesQtyByProduct.getOrDefault(p.getName(), p.getQuantity() != null ? p.getQuantity() : 0)
                    : (p.getQuantity() != null ? p.getQuantity() : 0);
            totalUnitSum += Math.max(0, units);
        }
        int othersSum = 0;
        for (int i = 0; i < rankedProducts.size(); i++) {
            Product p = rankedProducts.get(i);
            int units = !salesQtyByProduct.isEmpty()
                    ? salesQtyByProduct.getOrDefault(p.getName(), p.getQuantity() != null ? p.getQuantity() : 0)
                    : (p.getQuantity() != null ? p.getQuantity() : 0);
            units = Math.max(0, units);
            if (i < 4) {
                int pct = totalUnitSum > 0 ? (int) Math.round((units * 100.0) / totalUnitSum) : 0;
                Map<String, Object> item = new HashMap<>();
                item.put("name", p.getName());
                item.put("value", units);
                item.put("percent", pct);
                topProducts.add(item);
            } else {
                othersSum += units;
            }
        }
        if (othersSum > 0) {
            int pct = totalUnitSum > 0 ? (int) Math.round((othersSum * 100.0) / totalUnitSum) : 0;
            Map<String, Object> others = new HashMap<>();
            others.put("name", "Others");
            others.put("value", othersSum);
            others.put("percent", pct);
            topProducts.add(others);
        }

        // AI Demand Forecast derived from real active stock & sales history
        List<Map<String, Object>> aiForecast = products.stream()
                .filter(ProductService::isActive)
                .map(p -> {
                    int stock = p.getQuantity() != null ? p.getQuantity() : 0;
                    int threshold = p.getThreshold() != null ? p.getThreshold() : 10;
                    int sold = salesQtyByProduct.getOrDefault(p.getName(), 0);
                    int forecast = Math.max(sold * 2 + threshold, stock <= threshold ? threshold * 2 : stock);
                    int recommended = Math.max(0, forecast - stock);
                    Map<String, Object> m = new HashMap<>();
                    m.put("product", p.getName());
                    m.put("stock", stock);
                    m.put("forecast", forecast);
                    m.put("order", recommended);
                    return m;
                })
                .filter(m -> ((Integer) m.get("order")) > 0)
                .sorted((a, b) -> Integer.compare((Integer) b.get("order"), (Integer) a.get("order")))
                .limit(4)
                .toList();

        // Sales & Revenue chart series from actual sales
        List<String> chartLabels = new ArrayList<>();
        List<Double> chartSales = new ArrayList<>();
        List<Double> chartProfits = new ArrayList<>();
        sales.stream()
                .sorted(Comparator.comparing(SaleTransaction::getId))
                .forEach(s -> {
                    String lbl = s.getSaleDate() != null && !s.getSaleDate().isBlank()
                            ? (s.getSaleDate().length() > 10 ? s.getSaleDate().substring(0, 10) : s.getSaleDate())
                            : s.getInvoiceNumber();
                    double amt = s.getTotalAmount() != null ? s.getTotalAmount() : 0.0;
                    double profit = amt * 0.25;
                    if (s.getProductName() != null) {
                        Product matched = productsByName.get(s.getProductName().trim().toLowerCase());
                        if (matched != null && matched.getSellPrice() != null && matched.getBuyPrice() != null) {
                            int qty = s.getQuantity() != null ? s.getQuantity() : 1;
                            profit = Math.max(0.0, matched.getSellPrice() - matched.getBuyPrice()) * qty;
                        }
                    }
                    chartLabels.add(lbl);
                    chartSales.add(amt);
                    chartProfits.add(profit);
                });

        Map<String, Object> result = new HashMap<>();
        result.put("isEmpty", false);
        result.put("stats", Map.of(
                "totalProducts", totalProds,
                "totalSales", String.format("₹ %,.0f", totalSalesVal),
                "totalRevenue", String.format("₹ %,.0f", totalSalesVal > 0 ? totalSalesVal : totalStockVal),
                "totalProfit", String.format("₹ %,.0f", totalProfitVal)
        ));
        result.put("lowStockCount", lowStockAlerts.size());
        result.put("lowStockAlerts", lowStockAlerts);
        result.put("recentSales", recentSalesList);
        result.put("aiForecast", aiForecast);
        result.put("topProducts", topProducts);
        result.put("topProductsTotal", totalUnitSum);
        result.put("chartSeries", Map.of(
                "labels", chartLabels,
                "sales", chartSales,
                "profits", chartProfits
        ));
        return result;
    }

    private Map<String, Object> buildEmptyDashboard(User currentUser) {
        Map<String, Object> result = new HashMap<>();
        result.put("isEmpty", true);
        result.put("stats", Map.of(
                "totalProducts", 0,
                "totalSales", "₹ 0",
                "totalRevenue", "₹ 0",
                "totalProfit", "₹ 0"
        ));
        result.put("lowStockCount", 0);
        result.put("lowStockAlerts", Collections.emptyList());
        result.put("recentSales", Collections.emptyList());
        result.put("aiForecast", Collections.emptyList());
        result.put("topProducts", Collections.emptyList());
        result.put("topProductsTotal", 0);
        result.put("chartSeries", Map.of(
                "labels", Collections.emptyList(),
                "sales", Collections.emptyList(),
                "profits", Collections.emptyList()
        ));
        if (currentUser != null) {
            result.put("onboarding", Map.of(
                    "welcomeTitle", "Welcome to Quantix, " + currentUser.getName() + "!",
                    "status", "EMPTY_INVENTORY",
                    "message", "Your inventory is currently empty. Get started by adding your first product to track stock levels, warehouses, and sales in real time.",
                    "steps", List.of(
                            Map.of("step", 1, "title", "Add Products", "desc", "Create product records with SKUs, categories, and thresholds.", "action", "/add-product.html"),
                            Map.of("step", 2, "title", "Configure Warehouses", "desc", "Set up storage facilities and assign capacities.", "action", "/warehouses.html"),
                            Map.of("step", 3, "title", "Record Stock Movements", "desc", "Track stock-ins, transfers, and outgoing sales.", "action", "/stock-movements.html")
                    )
            ));
        }
        return result;
    }
}
