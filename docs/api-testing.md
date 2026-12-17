# Quantix Inventory Management System – API Testing Guide (Postman & JUnit/MockMvc)

This guide explains how to test the Quantix Inventory Management System REST APIs using **Postman** alongside the existing **JUnit 5 + Spring MockMvc** automated test suite.

---

## 1. Prerequisites & Starting the Backend

1. Ensure **Java 21**, **Maven** (or the included `./mvnw` / `mvnw.cmd` wrapper), and your **MySQL** server (`quantix_db` on `localhost:3306`) are running.
2. Start the Spring Boot backend (uses the default `dev` profile in `src/main/resources/application.properties` on port `8080`):
   ```powershell
   .\mvnw.cmd spring-boot:run
   ```
   > **Data safety note:** Never run destructive database resets against `quantix_db`. The included Postman collection creates ephemeral customer accounts (`postman_a_<timestamp>@example.com` and `postman_b_<timestamp>@example.com`), runs assertions against isolated test workspaces, and cleans up its created records in Folder 17.
3. Verify the backend is healthy before importing or running requests:
   ```powershell
   Invoke-RestMethod http://localhost:8080/api/health
   ```
   Expected response: HTTP `200 OK` with `"status": "UP"` and `"database": "UP"`.

---

## 2. Importing the Postman Collection and Environment

Open Postman Desktop or Postman Web (`https://priyanka-5388037.postman.co/home`) and import both files from the repository root:

1. **Collection:** `Quantix_Inventory_Management_API.postman_collection.json` (`Quantix Inventory Management API`, 117 requests across 17 folders)
2. **Environment:** `Quantix_Local_Development.postman_environment.json` (`Quantix Local Development`)

In Postman:
1. Click **Import** (top left) and select both JSON files.
2. Select **`Quantix Local Development`** in the top-right **Environment** selector.

---

## 3. Configuring Environment Variables

The `Quantix Local Development` environment intentionally leaves credential and runtime ID fields blank so no passwords or secrets are committed to Git:

| Variable | Default / Purpose |
|---|---|
| `baseUrl` | `http://localhost:8080` (base URL of the Spring Boot server) |
| `frontendOrigin` | `http://localhost:8080` (sent as `Origin` header on API requests so Spring Security returns JSON `401` rather than an HTML redirect when unauthenticated) |
| `sessionCookie` | Optional manual `QUANTIX_SESSION` cookie value (Postman manages cookies automatically via Cookie Jar, and the collection pre-request script sends `QUANTIX_SESSION={{sessionCookie}}` only when set) |
| `csrfToken` | Disabled (`enabled: false`); Spring Security CSRF protection is currently disabled in `SecurityConfig` for REST calls |
| `testUserPassword` | Optional password used for generated test accounts. If left blank, the `Register Customer A` pre-request script generates an ephemeral in-memory password in `runtimeTestPassword` for that run only |
| `runtimeTestPassword` / `runtimeUpdatedPassword` | Ephemeral passwords populated at runtime during Collection Runner execution |
| `productId`, `categoryId`, `brandId`, `warehouseId`, `poId`, `saleId`, `movementId`, `transferId`, `adjustmentId`, `notificationId`, etc. | Auto-populated by collection test scripts when creating records in sequence |
| `reportStartDate` / `reportEndDate` | `2026-01-01` / `2026-12-31` |

---

## 4. How Authentication & Session Cookies Work

Quantix uses **Spring Security stateful HTTP sessions** backed by the `QUANTIX_SESSION` cookie (`server.servlet.session.cookie.name=QUANTIX_SESSION` in `application.properties`):

1. **Customer Registration (`POST /api/auth/register`)**: Creates a new isolated `CUSTOMER` workspace with zero sample data.
2. **Customer Login (`POST /api/auth/login`)**: Authenticates email/password with BCrypt and sets `Set-Cookie: QUANTIX_SESSION=...; HttpOnly`.
3. **Demo Login (`POST /api/auth/demo`)**: Opens the read-only `DEMO` workspace session without exposing any demo password in source code or Postman files.
4. **Session Persistence in Postman**:
   - **Desktop App / Browser Agent:** Postman automatically captures `QUANTIX_SESSION` from `Set-Cookie` and sends it on subsequent requests to `{{baseUrl}}`.
   - **Postman Web without Desktop Agent:** Make sure Postman Desktop Agent is active so browser CORS/cookie restrictions do not block `HttpOnly` session cookies to `localhost:8080`.
   - **Security Headers:** Every API request includes `X-Requested-With: XMLHttpRequest` and `Origin: {{frontendOrigin}}`, matching Quantix frontend `fetch` calls so unauthenticated requests reliably return HTTP `401 {"error":"Unauthorized"}`.

---

## 5. Collection Folder Structure (17 Modules, 117 Requests)

| Folder | Mapped Backend Endpoints | Coverage |
|---|---|---|
| **1. Authentication** | `/api/health`, `/api/auth/register`, `/api/auth/login`, `/api/auth/me` | Health check, unauthenticated `401`, signup, duplicate email `400`, password mismatch `400`, wrong password `401`, valid login, current user |
| **2. Dashboard** | `/api/dashboard`, `/api/dashboard/stats` | Initial empty customer metrics (`totalProducts = 0`) |
| **3. Products** | `/api/products`, `/api/products/{id}` | Create active & inactive products, duplicate SKU `400`, list, get by ID, update, delete |
| **4. Categories** | `/api/categories`, `/api/categories/{id}` | Full CRUD + Bean Validation (`@Valid`) missing-name `400` |
| **5. Brands** | `/api/brands`, `/api/brands/{id}` | Full CRUD + Bean Validation missing-name `400` |
| **6. Inventory** | `/api/products/stats`, `/api/products/{id}` | Aggregates Inventory Overview metrics via `/api/products/stats` and updates product stock allocation |
| **7. Warehouses** | `/api/warehouses`, `/api/warehouses/stats`, `/api/warehouses/{id}` | Create source/dest warehouses, duplicate code `400`, list, stats, get by ID, update |
| **8. Suppliers** | `/api/suppliers`, `/api/suppliers/{id}` | Full CRUD + missing-name `400` |
| **9. Purchase Orders** | `/api/purchase-orders`, `/api/purchase-orders/{id}`, `/api/purchase-orders/{id}/status` | Pending PO creation, missing fields `400`, mark `Received` (adds stock), verify product stock increase, update, delete |
| **10. Sales** | `/api/sales`, `/api/sales/{id}` | Sale creation (deducts stock), insufficient stock `400`, update, delete (restores stock) |
| **11. Stock Movements** | `/api/stock-movements`, `/api/stock-movements/analytics`, `/api/stock-movements/{id}` | Record Stock In, duplicate `referenceNo` `400`, insufficient Stock Out `400`, paginated search/filter, analytics, update |
| **12. Stock Transfers** | `/api/stock-transfers`, `/api/stock-transfers/{id}` | Create transfer, same source/destination validation `400`, list, get by ID, update, delete |
| **13. Adjustments** | `/api/adjustments`, `/api/adjustments/{id}` | Positive adjustment, negative resulting stock `400`, list, get by ID, update, delete |
| **14. Reports** | `/api/reports/analytics`, `/api/dashboard` | Unfiltered & filtered (`startDate`, `endDate`, `channel`) revenue/rawProfit/KPI checks |
| **15. Forecasting** | `/api/forecasting` | Demand predictions, restock recommendations, historical summary |
| **16. Notifications** | `/api/notifications`, `/unread-count`, `/{id}/read`, `/read-all`, `/{id}` | Low-stock alert trigger, unread count sync, mark read / read-all, custom notification create & delete (`200 OK`) |
| **17. Settings** | `/api/auth/profile`, `/api/auth/password`, `/api/auth/logout`, `/api/auth/demo` | Profile update, password change & wrong-password `400`, Customer B cross-workspace `403` isolation checks, same-code across workspaces allowed, Demo read-only `403` checks, cleanup deletes & logout |

> **Note on CSV Exports:** Quantix generates CSV downloads client-side in JavaScript from the JSON returned by `/api/reports/analytics`, `/api/dashboard`, and module list endpoints (`/api/products`, `/api/suppliers`, `/api/sales`, etc.); there is no separate `/api/*/export` backend endpoint. The Postman collection asserts the exact underlying JSON fields used to build those CSV files.

---

## 6. Executing Requests & Running the Full Suite

### Single Request Execution
1. Run `1. Authentication -> Login Customer A` (or `Register Customer A` first, or `17. Settings -> Demo Workspace Login`).
2. Postman stores `QUANTIX_SESSION` automatically in its Cookie Jar.
3. Run any module request (populate `productId`, `warehouseId`, etc. if skipping creation requests).

### Full Collection Runner Execution
1. Open the **`Quantix Inventory Management API`** collection and click **Run**.
2. Confirm **`Quantix Local Development`** is selected as the environment.
3. Keep all 17 folders selected in sequential order (requests pass dynamic IDs and passwords forward via `pm.environment` variables and clean up Customer A's test records at the end of Folder 17).
4. Click **Run Quantix Inventory Management API**.

### Interpreting Test Results
Each request includes **Tests** assertions checking:
- Expected HTTP status (`200 OK`, `204 No Content`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`).
- JSON structure (`pm.response.json()` field types, non-empty arrays, exact inventory arithmetic such as stock updates on PO Receive / Sale / Transfer / Adjustment).
- Multi-tenant isolation (`403` when Customer B accesses Customer A's product/notification IDs).
- Demo immutability (`403` on `POST`, `PUT`, `DELETE` when authenticated via `/api/auth/demo`).

A green `PASS` on all assertions indicates the backend contracts, workspace isolation, and read-only Demo guards are operating as expected.

---

## 7. Running the Existing JUnit 5 & Spring MockMvc Tests

Postman complements — and does **not** replace — the existing automated JUnit 5 / MockMvc test suite, which runs safely against an isolated in-memory H2 database (`test` profile):

```powershell
.\mvnw.cmd test
```

Check `target/surefire-reports/` or the Maven output summary (`Tests run: ..., Failures: 0, Errors: 0, Skipped: 0`).

