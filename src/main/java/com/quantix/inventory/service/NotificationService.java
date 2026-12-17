package com.quantix.inventory.service;

import com.quantix.inventory.dto.NotificationDto;
import com.quantix.inventory.entity.*;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.*;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final ProductRepository productRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final SaleRepository saleRepository;
    private final WarehouseRepository warehouseRepository;
    private final CurrentUserService currentUserService;

    private final List<NotificationDto> demoNotifications = new CopyOnWriteArrayList<>();
    private final AtomicLong idGenerator = new AtomicLong(100);

    private synchronized void ensureDemoNotificationsInitialized(User demoUser) {
        if (!demoNotifications.isEmpty()) return;

        long id = 1L;
        List<Product> products = productRepository.findByUser(demoUser);
        for (Product p : products) {
            if (!ProductService.isActive(p)) continue;
            String avail = ProductService.resolveAvailabilityStatus(p);
            if ("Out of Stock".equals(avail)) {
                demoNotifications.add(NotificationDto.builder()
                        .id(id++)
                        .title("Out of Stock Alert")
                        .description("Product \"" + p.getName() + "\" (" + (p.getSku() != null ? p.getSku() : "-") + ") has 0 units available.")
                        .category("alerts").priority("high").time("Just now").icon("alert-triangle").color("red").unread(true)
                        .actionUrl("products.html").actionText("Restock Item").build());
            } else if ("Low Stock".equals(avail)) {
                demoNotifications.add(NotificationDto.builder()
                        .id(id++)
                        .title("Low Stock Alert")
                        .description("Product \"" + p.getName() + "\" is running low. Current stock: " + p.getQuantity() + " units (threshold: " + p.getThreshold() + ").")
                        .category("alerts").priority("high").time("2 hours ago").icon("package").color("orange").unread(true)
                        .actionUrl("stock.html").actionText("Inspect Stock").build());
            }
        }

        List<PurchaseOrder> pos = purchaseOrderRepository.findByUser(demoUser);
        for (PurchaseOrder po : pos.stream().limit(2).toList()) {
            demoNotifications.add(NotificationDto.builder()
                    .id(id++)
                    .title("Purchase Order " + po.getStatus())
                    .description("Order " + po.getPoNumber() + " (" + po.getProductName() + " × " + po.getQuantity() + ") is " + po.getStatus() + ".")
                    .category("Pending".equalsIgnoreCase(po.getStatus()) ? "activities" : "info")
                    .priority("Pending".equalsIgnoreCase(po.getStatus()) ? "low" : "info")
                    .time("6 hours ago").icon("file-text").color("blue").unread(true)
                    .actionUrl("purchase-orders.html").actionText("View Purchase Order").build());
        }

        List<SaleTransaction> sales = saleRepository.findByUser(demoUser);
        if (!sales.isEmpty()) {
            SaleTransaction latest = sales.get(sales.size() - 1);
            demoNotifications.add(NotificationDto.builder()
                    .id(id++)
                    .title("Sale Recorded")
                    .description("Invoice " + latest.getInvoiceNumber() + " for " + (latest.getProductName() != null ? latest.getProductName() : latest.getCustomerName()) + " (" + latest.getPaymentStatus() + ").")
                    .category("activities").priority("low").time("1 day ago").icon("check-circle").color("green").unread(false)
                    .actionUrl("sales.html").actionText("View Sales").build());
        }

        List<Warehouse> warehouses = warehouseRepository.findByUser(demoUser);
        for (Warehouse w : warehouses) {
            if (w.getCapacity() != null && w.getCapacity() > 0 && w.getUsed() != null) {
                double pct = (w.getUsed() * 100.0) / w.getCapacity();
                if (pct >= 75.0) {
                    demoNotifications.add(NotificationDto.builder()
                            .id(id++)
                            .title("Warehouse Utilization Notice")
                            .description(w.getName() + " is currently at " + Math.round(pct) + "% storage capacity.")
                            .category("info").priority("medium").time("1 day ago").icon("clock").color("orange").unread(false)
                            .actionUrl("warehouses.html").actionText("Manage Warehouse").build());
                    break;
                }
            }
        }
    }

    @Transactional
    public void syncCustomerNotifications(User customer) {
        List<Product> products = productRepository.findByUser(customer);
        List<Notification> existing = notificationRepository.findByUser(customer);
        Map<String, Notification> byEventKey = new HashMap<>();
        for (Notification n : existing) {
            if (n.getEventKey() != null) {
                byEventKey.put(n.getEventKey(), n);
            }
        }

        Set<String> activeEventKeys = new HashSet<>();
        for (Product p : products) {
            if (!ProductService.isActive(p)) continue;
            String avail = ProductService.resolveAvailabilityStatus(p);
            if ("Out of Stock".equals(avail) || "Low Stock".equals(avail)) {
                boolean isOut = "Out of Stock".equals(avail);
                String eventKey = "STOCK:" + p.getId() + ":" + (isOut ? "OUT" : "LOW");
                activeEventKeys.add(eventKey);

                Notification prev = byEventKey.get(eventKey);
                String desc = isOut
                        ? "Product \"" + p.getName() + "\" has 0 units available (threshold: " + p.getThreshold() + ")."
                        : "Product \"" + p.getName() + "\" is running low. Current stock: " + p.getQuantity() + " units (threshold: " + p.getThreshold() + ").";

                if (prev == null) {
                    Notification created = Notification.builder()
                            .title(isOut ? "Out of Stock Alert" : "Low Stock Alert")
                            .description(desc)
                            .category("alerts")
                            .priority("high")
                            .timeLabel("Just now")
                            .icon("alert-triangle")
                            .color("red")
                            .unread(true)
                            .dismissed(false)
                            .eventKey(eventKey)
                            .actionUrl("products.html")
                            .actionText("Restock Item")
                            .user(customer)
                            .build();
                    notificationRepository.save(created);
                    byEventKey.put(eventKey, created);
                } else if (!prev.isDismissed() && !desc.equals(prev.getDescription())) {
                    prev.setDescription(desc);
                    notificationRepository.save(prev);
                }
            }
        }

        // Dismiss resolved stock alerts (restocked above threshold or marked Inactive) so stale stock alerts don't linger
        for (Notification n : existing) {
            if (n.getEventKey() != null && n.getEventKey().startsWith("STOCK:") && !activeEventKeys.contains(n.getEventKey())) {
                if (!n.isDismissed()) {
                    n.setDismissed(true);
                    n.setUnread(false);
                    notificationRepository.save(n);
                }
            }
        }

        // Welcome onboarding notification when workspace has 0 products
        String welcomeKey = "WELCOME:" + customer.getId();
        if (products.isEmpty()) {
            if (!byEventKey.containsKey(welcomeKey)) {
                notificationRepository.save(Notification.builder()
                        .title("Welcome to Quantix")
                        .description("Your workspace is ready! Start by adding your first product to track stock levels, warehouses, and sales in real time.")
                        .category("info")
                        .priority("info")
                        .timeLabel("Just now")
                        .icon("layers")
                        .color("blue")
                        .unread(true)
                        .dismissed(false)
                        .eventKey(welcomeKey)
                        .actionUrl("products.html")
                        .actionText("Add First Product")
                        .user(customer)
                        .build());
            }
        } else {
            Notification welcomeNotif = byEventKey.get(welcomeKey);
            if (welcomeNotif != null && !welcomeNotif.isDismissed() && welcomeNotif.isUnread()) {
                welcomeNotif.setUnread(false);
                notificationRepository.save(welcomeNotif);
            }
        }
    }

    @Transactional
    public List<NotificationDto> getAllNotifications() {
        User currentUser = currentUserService.getCurrentUser();
        if (currentUser == null) {
            return Collections.emptyList();
        }

        if ("DEMO".equalsIgnoreCase(currentUser.getAccountType())) {
            ensureDemoNotificationsInitialized(currentUser);
            return new ArrayList<>(demoNotifications);
        }

        syncCustomerNotifications(currentUser);
        return notificationRepository.findByUserAndDismissedFalseOrderByIdDesc(currentUser).stream()
                .map(this::mapToDto)
                .toList();
    }

    @Transactional
    public long getUnreadCount() {
        return getAllNotifications().stream().filter(NotificationDto::isUnread).count();
    }

    @Transactional
    public boolean markAsRead(Long id) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        if ("DEMO".equalsIgnoreCase(currentUser.getAccountType())) {
            Optional<NotificationDto> found = demoNotifications.stream().filter(n -> n.getId().equals(id)).findFirst();
            if (found.isPresent()) {
                found.get().setUnread(false);
                return true;
            }
            return false;
        }

        Notification notif = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (notif.getUser() == null || !notif.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("Access denied: You do not own this notification");
        }
        notif.setUnread(false);
        notificationRepository.save(notif);
        return true;
    }

    @Transactional
    public void markAllAsRead() {
        User currentUser = currentUserService.getRequiredCurrentUser();
        if ("DEMO".equalsIgnoreCase(currentUser.getAccountType())) {
            demoNotifications.forEach(n -> n.setUnread(false));
            return;
        }

        List<Notification> list = notificationRepository.findByUserAndDismissedFalseOrderByIdDesc(currentUser);
        for (Notification n : list) {
            if (n.isUnread()) {
                n.setUnread(false);
                notificationRepository.save(n);
            }
        }
    }

    @Transactional
    public boolean deleteNotification(Long id) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        if ("DEMO".equalsIgnoreCase(currentUser.getAccountType())) {
            return demoNotifications.removeIf(n -> n.getId().equals(id));
        }

        Notification notif = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (notif.getUser() == null || !notif.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("Access denied: You do not own this notification");
        }
        notif.setDismissed(true);
        notif.setUnread(false);
        notificationRepository.save(notif);
        return true;
    }

    @Transactional
    public void clearAll() {
        User currentUser = currentUserService.getRequiredCurrentUser();
        if ("DEMO".equalsIgnoreCase(currentUser.getAccountType())) {
            demoNotifications.clear();
            return;
        }

        List<Notification> list = notificationRepository.findByUserAndDismissedFalseOrderByIdDesc(currentUser);
        for (Notification n : list) {
            n.setDismissed(true);
            n.setUnread(false);
            notificationRepository.save(n);
        }
    }

    @Transactional
    public NotificationDto createNotification(NotificationDto dto) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        if ("DEMO".equalsIgnoreCase(currentUser.getAccountType())) {
            if (dto.getId() == null) {
                dto.setId(idGenerator.incrementAndGet());
            }
            dto.setUnread(true);
            demoNotifications.add(0, dto);
            return dto;
        }

        Notification entity = Notification.builder()
                .title(dto.getTitle() != null ? dto.getTitle() : "Notification")
                .description(dto.getDescription() != null ? dto.getDescription() : "")
                .category(dto.getCategory() != null ? dto.getCategory() : "info")
                .priority(dto.getPriority() != null ? dto.getPriority() : "info")
                .timeLabel(dto.getTime() != null ? dto.getTime() : "Just now")
                .icon(dto.getIcon() != null ? dto.getIcon() : "bell")
                .color(dto.getColor() != null ? dto.getColor() : "blue")
                .unread(true)
                .dismissed(false)
                .actionUrl(dto.getActionUrl())
                .actionText(dto.getActionText())
                .user(currentUser)
                .build();
        return mapToDto(notificationRepository.save(entity));
    }

    private NotificationDto mapToDto(Notification n) {
        String timeStr = n.getTimeLabel();
        if (n.getCreatedAt() != null) {
            long mins = Duration.between(n.getCreatedAt(), LocalDateTime.now()).toMinutes();
            if (mins < 1) timeStr = "Just now";
            else if (mins < 60) timeStr = mins + " min" + (mins == 1 ? "" : "s") + " ago";
            else if (mins < 1440) {
                long hrs = mins / 60;
                timeStr = hrs + " hour" + (hrs == 1 ? "" : "s") + " ago";
            } else {
                long days = mins / 1440;
                timeStr = days + " day" + (days == 1 ? "" : "s") + " ago";
            }
        }

        return NotificationDto.builder()
                .id(n.getId())
                .title(n.getTitle())
                .description(n.getDescription())
                .category(n.getCategory())
                .priority(n.getPriority())
                .time(timeStr)
                .icon(n.getIcon())
                .color(n.getColor())
                .unread(n.isUnread())
                .actionUrl(n.getActionUrl())
                .actionText(n.getActionText())
                .build();
    }
}
