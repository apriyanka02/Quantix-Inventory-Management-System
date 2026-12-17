package com.quantix.inventory.service;

import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.PurchaseOrder;
import com.quantix.inventory.entity.SaleTransaction;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.PurchaseOrderRepository;
import com.quantix.inventory.repository.SaleRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final ProductRepository productRepository;
    private final SaleRepository saleRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final CurrentUserService currentUserService;

    public Map<String, Object> getReportAnalytics(String startDate, String endDate, String channel) {
        User currentUser = currentUserService.getRequiredCurrentUser();

        List<SaleTransaction> allSales = saleRepository.findByUser(currentUser);
        List<Product> products = productRepository.findByUser(currentUser);
        List<PurchaseOrder> allPurchaseOrders = purchaseOrderRepository.findByUser(currentUser);

        if (allSales.isEmpty() && products.isEmpty() && allPurchaseOrders.isEmpty()) {
            return buildEmptyReport();
        }

        LocalDate fromDate = parseFlexibleDate(startDate);
        LocalDate toDate = parseFlexibleDate(endDate);

        List<SaleTransaction> sales = allSales.stream()
                .filter(s -> matchesChannel(s.getSalesChannel(), channel))
                .filter(s -> {
                    if (fromDate == null && toDate == null) return true;
                    LocalDate d = parseFlexibleDate(s.getSaleDate());
                    if (d == null && s.getCreatedAt() != null) d = s.getCreatedAt().toLocalDate();
                    if (d == null) return true;
                    if (fromDate != null && d.isBefore(fromDate)) return false;
                    if (toDate != null && d.isAfter(toDate)) return false;
                    return true;
                })
                .toList();

        List<PurchaseOrder> purchaseOrders = allPurchaseOrders.stream()
                .filter(po -> {
                    if (fromDate == null && toDate == null) return true;
                    LocalDate d = parseFlexibleDate(po.getOrderDate());
                    if (d == null && po.getCreatedAt() != null) d = po.getCreatedAt().toLocalDate();
                    if (d == null) return true;
                    if (fromDate != null && d.isBefore(fromDate)) return false;
                    if (toDate != null && d.isAfter(toDate)) return false;
                    return true;
                })
                .toList();

        Map<String, Product> productByName = new HashMap<>();
        for (Product p : products) {
            if (p.getName() != null) {
                productByName.put(p.getName().toLowerCase(), p);
            }
        }

        double totalSales = 0.0;
        double totalProfit = 0.0;
        double totalReturns = 0.0;

        Map<String, Double> revenueByCategory = new LinkedHashMap<>();
        Map<String, Integer> unitsSoldByProduct = new HashMap<>();
        Map<String, Double> revenueByProduct = new HashMap<>();

        for (SaleTransaction s : sales) {
            double amt = s.getTotalAmount() != null ? s.getTotalAmount() : 0.0;
            if ("Failed".equalsIgnoreCase(s.getPaymentStatus())) {
                totalReturns += amt;
                continue;
            }
            totalSales += amt;

            String pName = s.getProductName() != null ? s.getProductName() : "General Sale";
            int qty = s.getQuantity() != null ? s.getQuantity() : 1;
            unitsSoldByProduct.merge(pName, qty, Integer::sum);
            revenueByProduct.merge(pName, amt, Double::sum);

            Product matched = productByName.get(pName.toLowerCase());
            String category = (matched != null && matched.getCategory() != null) ? matched.getCategory() : "General";
            revenueByCategory.merge(category, amt, Double::sum);

            if (matched != null && matched.getSellPrice() != null && matched.getBuyPrice() != null) {
                totalProfit += (matched.getSellPrice() - matched.getBuyPrice()) * qty;
            } else {
                totalProfit += amt * 0.25;
            }
        }

        boolean hasActiveFilter = (fromDate != null || toDate != null || (channel != null && !channel.isBlank() && !"all".equalsIgnoreCase(channel)));
        if (revenueByCategory.isEmpty() && !hasActiveFilter) {
            for (Product p : products) {
                String cat = p.getCategory() != null ? p.getCategory() : "General";
                double val = (p.getSellPrice() != null ? p.getSellPrice() : 0.0) * (p.getQuantity() != null ? p.getQuantity() : 0);
                revenueByCategory.merge(cat, val, Double::sum);
            }
        }

        double catSum = revenueByCategory.values().stream().mapToDouble(Double::doubleValue).sum();
        List<Map<String, Object>> categoryBreakdown = new ArrayList<>();
        for (Map.Entry<String, Double> entry : revenueByCategory.entrySet()) {
            double pct = catSum > 0 ? Math.round((entry.getValue() / catSum) * 1000.0) / 10.0 : 0.0;
            categoryBreakdown.add(Map.of(
                    "category", entry.getKey(),
                    "amount", entry.getValue(),
                    "percentage", pct
            ));
        }

        List<Map<String, Object>> topProducts = new ArrayList<>();
        for (Product p : products) {
            int sold = unitsSoldByProduct.getOrDefault(p.getName(), 0);
            double rev = revenueByProduct.getOrDefault(p.getName(), 0.0);
            if (hasActiveFilter && sold == 0 && rev == 0.0) {
                continue;
            }
            Map<String, Object> tp = new LinkedHashMap<>();
            tp.put("name", p.getName());
            tp.put("sku", p.getSku() != null ? p.getSku() : "-");
            tp.put("category", p.getCategory() != null ? p.getCategory() : "General");
            tp.put("sold", sold);
            tp.put("stock", p.getQuantity() != null ? p.getQuantity() : 0);
            tp.put("threshold", p.getThreshold() != null ? p.getThreshold() : 0);
            tp.put("lifecycleStatus", ProductService.resolveLifecycleStatus(p));
            tp.put("availabilityStatus", ProductService.resolveAvailabilityStatus(p));
            tp.put("revenue", String.format("₹%,.2f", rev));
            tp.put("rawRevenue", rev);
            topProducts.add(tp);
        }
        topProducts.sort((a, b) -> Double.compare((Double) b.get("rawRevenue"), (Double) a.get("rawRevenue")));

        List<Map<String, Object>> lowStockItems = products.stream()
                .filter(ProductService::isActive)
                .filter(p -> p.getQuantity() != null && p.getThreshold() != null && p.getQuantity() <= p.getThreshold())
                .sorted(Comparator.comparingInt(p -> p.getQuantity() != null ? p.getQuantity() : 0))
                .map(p -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("name", p.getName());
                    m.put("sku", p.getSku() != null ? p.getSku() : "-");
                    m.put("category", p.getCategory() != null ? p.getCategory() : "General");
                    m.put("stock", p.getQuantity() != null ? p.getQuantity() : 0);
                    m.put("threshold", p.getThreshold() != null ? p.getThreshold() : 0);
                    m.put("availabilityStatus", ProductService.resolveAvailabilityStatus(p));
                    return m;
                })
                .toList();

        List<Map<String, Object>> purchaseItems = purchaseOrders.stream()
                .map(po -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("poNumber", po.getPoNumber());
                    m.put("supplier", po.getSupplier());
                    m.put("orderDate", po.getOrderDate());
                    m.put("quantity", po.getQuantity() != null ? po.getQuantity() : (po.getItemsCount() != null ? po.getItemsCount() : 0));
                    m.put("totalAmount", po.getTotalAmount() != null ? po.getTotalAmount() : 0.0);
                    m.put("status", po.getStatus());
                    return m;
                })
                .toList();

        double inventoryValue = products.stream()
                .mapToDouble(p -> (p.getBuyPrice() != null ? p.getBuyPrice() : 0.0) * (p.getQuantity() != null ? p.getQuantity() : 0))
                .sum();

        double purchaseTotal = purchaseOrders.stream()
                .mapToDouble(po -> po.getTotalAmount() != null ? po.getTotalAmount() : 0.0)
                .sum();

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("totalSales", String.format("₹%,.2f", totalSales));
        kpis.put("totalProfit", String.format("₹%,.2f", totalProfit));
        kpis.put("totalOrders", sales.size());
        kpis.put("totalReturns", String.format("₹%,.2f", totalReturns));
        kpis.put("rawSales", totalSales);
        kpis.put("rawProfit", totalProfit);
        kpis.put("rawReturns", totalReturns);
        kpis.put("lowStockCount", lowStockItems.size());
        kpis.put("inventoryValue", String.format("₹%,.2f", inventoryValue));
        kpis.put("purchaseCount", purchaseOrders.size());
        kpis.put("purchaseTotal", String.format("₹%,.2f", purchaseTotal));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("isEmpty", false);
        result.put("kpis", kpis);
        result.put("categoryBreakdown", categoryBreakdown);
        result.put("topProducts", topProducts);
        result.put("lowStockItems", lowStockItems);
        result.put("purchaseItems", purchaseItems);
        result.put("items", sales);
        return result;
    }

    private Map<String, Object> buildEmptyReport() {
        Map<String, Object> emptyKpis = new LinkedHashMap<>();
        emptyKpis.put("totalSales", "₹0.00");
        emptyKpis.put("totalProfit", "₹0.00");
        emptyKpis.put("totalOrders", 0);
        emptyKpis.put("totalReturns", "₹0.00");
        emptyKpis.put("rawSales", 0.0);
        emptyKpis.put("rawProfit", 0.0);
        emptyKpis.put("rawReturns", 0.0);
        emptyKpis.put("lowStockCount", 0);
        emptyKpis.put("inventoryValue", "₹0.00");
        emptyKpis.put("purchaseCount", 0);
        emptyKpis.put("purchaseTotal", "₹0.00");

        Map<String, Object> emptyRes = new LinkedHashMap<>();
        emptyRes.put("isEmpty", true);
        emptyRes.put("kpis", emptyKpis);
        emptyRes.put("categoryBreakdown", Collections.emptyList());
        emptyRes.put("topProducts", Collections.emptyList());
        emptyRes.put("lowStockItems", Collections.emptyList());
        emptyRes.put("purchaseItems", Collections.emptyList());
        emptyRes.put("items", Collections.emptyList());
        return emptyRes;
    }

    private LocalDate parseFlexibleDate(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String s = raw.trim();
        if (s.length() >= 10 && Character.isDigit(s.charAt(0)) && s.charAt(4) == '-') {
            try {
                return LocalDate.parse(s.substring(0, 10));
            } catch (DateTimeParseException ignored) {}
        }
        List<DateTimeFormatter> fmts = List.of(
                DateTimeFormatter.ofPattern("MMM dd, yyyy", Locale.ENGLISH),
                DateTimeFormatter.ofPattern("MMM d, yyyy", Locale.ENGLISH),
                DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH),
                DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH),
                DateTimeFormatter.ISO_LOCAL_DATE
        );
        for (DateTimeFormatter f : fmts) {
            try {
                return LocalDate.parse(s, f);
            } catch (DateTimeParseException ignored) {}
        }
        return null;
    }

    private boolean matchesChannel(String saleChannel, String requestedChannel) {
        if (requestedChannel == null || requestedChannel.isBlank() || "all".equalsIgnoreCase(requestedChannel.trim())) {
            return true;
        }
        if (saleChannel == null) return false;
        String sc = saleChannel.trim().toLowerCase();
        String req = requestedChannel.trim().toLowerCase();
        if ("online".equals(req)) return sc.contains("online");
        return sc.contains(req);
    }
}

