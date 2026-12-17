# Quantix – Inventory Management System

**A Smart Inventory Management System built with Java 21 and Spring Boot**

Quantix is a web-based Inventory Management System designed to simplify inventory operations, improve stock visibility, and support data-driven inventory decisions.

It provides a centralized platform for managing products, categories, brands, stock levels, inventory movements, and reports. It also incorporates historical-sales-based demand estimation and restocking recommendations to help businesses make better inventory decisions.

---

## 📌 Project Overview

Managing inventory manually can lead to inaccurate stock records, delayed restocking, and limited visibility into business operations.

Quantix addresses these challenges through a centralized inventory management platform that combines product management, stock monitoring, inventory tracking, reporting, and demand estimation.

The application follows a layered backend architecture using Spring Boot, Spring Data JPA, Hibernate, and MySQL.

---

## ✨ Key Features

### 1. Dashboard
- Centralized inventory overview.
- Key inventory metrics and business statistics.
- Low-stock notifications.
- Quick access to important inventory operations.

### 2. Product Management
- Create, view, update, and manage products.
- Organize products using categories and brands.
- Search and filter product information.
- Maintain product details and stock information.

### 3. Inventory Management
- Monitor available stock quantities.
- Track stock movements.
- Manage inventory transfers.
- Maintain inventory visibility across operations.

### 4. Low-Stock Monitoring
- Identify products below their configured stock thresholds.
- Display low-stock alerts.
- Support timely restocking decisions.

### 5. Demand Estimation and Restocking Recommendations
- Analyze historical sales information.
- Estimate product demand using rule-based calculations.
- Generate restocking suggestions based on inventory and demand information.
- Help reduce the risk of stock shortages.

### 6. Reports and Analytics
- Inventory and profit-related reports.
- Dashboard-based inventory insights.
- Search and filter report data.
- CSV data export.

### 7. Authentication and Security
- User registration and login.
- Spring Security integration.
- Protected application operations.

### 8. Notifications
- Dashboard notifications for relevant inventory events.
- Low-stock notification visibility.

---

## ⭐ What Makes Quantix Different?

Quantix is designed to go beyond basic product CRUD operations.

| Capability | Basic Inventory Application | Quantix |
|---|---|---|
| Product management | ✓ | ✓ |
| Category and brand management | Sometimes | ✓ |
| Stock monitoring | ✓ | ✓ |
| Stock movement tracking | Limited | ✓ |
| Inventory transfers | Not always | ✓ |
| Low-stock monitoring | Basic | ✓ |
| Historical-sales-based demand estimation | Usually absent | ✓ |
| Restocking recommendations | Usually absent | ✓ |
| Profit-related reporting | Varies | ✓ |
| Dashboard notifications | Varies | ✓ |

### Key Differentiators

**1. Inventory visibility beyond product records**

Quantix brings product information, stock levels, stock movements, and transfers into a connected inventory workflow.

**2. Data-driven restocking support**

Instead of relying only on fixed stock thresholds, Quantix incorporates historical sales information into demand estimation and restocking suggestions.

**3. Centralized inventory operations**

Product management, stock monitoring, notifications, and reporting are accessible through one application.

**4. Business-oriented reporting**

Quantix includes profit-related reporting and inventory insights to help users understand more than just the number of products available.

*Note: Demand estimation and restocking recommendations currently use rule-based calculations, not a trained machine learning model.*

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Java 21 | Backend programming |
| Spring Boot | Application framework |
| Spring Web | REST API development |
| Spring Data JPA | Database access and repository abstraction |
| Hibernate ORM | Object-relational mapping |
| Jakarta Persistence (JPA) | ORM specification and annotations |
| Spring Security | Authentication and authorization |
| MySQL | Relational database |
| HTML5 | Frontend structure |
| CSS3 | Frontend styling |
| JavaScript | Frontend functionality |
| Maven | Dependency management and build |
| Postman | API testing |
| Git & GitHub | Version control |

---

## 🏗️ System Architecture

Quantix follows a layered architecture to separate application responsibilities and improve maintainability.

### Architecture Diagram

```mermaid
flowchart TB
    A["User / Browser"] --> B["Frontend<br/>HTML, CSS, JavaScript"]
    B --> C["Spring Boot Application"]
    C --> D["Controller Layer<br/>REST API"]
    D --> E["Service Layer<br/>Business Logic"]
    E --> F["Repository Layer<br/>Spring Data JPA"]
    F --> G["Hibernate ORM"]
    G --> H[("MySQL Database")]
```

### Backend Layer Responsibilities

| Layer | Responsibility |
|---|---|
| Controller | Handles HTTP requests and API responses |
| Service | Implements business logic and calculations |
| Repository | Performs database access |
| Entity | Maps Java objects to database tables |
| Database | Stores application data |

---

## 🔄 Inventory Workflow

The following diagram illustrates the general inventory management workflow.

```mermaid
flowchart TD
    A["User Login"] --> B["Dashboard"]
    B --> C["Manage Products"]
    C --> D["Manage Categories & Brands"]
    D --> E["Monitor Stock"]
    E --> F["Record Stock Movements"]
    F --> G["Update Inventory"]
    G --> H{"Stock Below Threshold?"}
    H -->|Yes| I["Generate Low-Stock Alert"]
    H -->|No| J["Continue Monitoring"]
    I --> K["Restocking Suggestions"]
    J --> L["Reports & Analytics"]
    K --> L
```

---

## 📊 Demand Estimation Workflow

Quantix incorporates historical sales information into its rule-based demand estimation process.

```mermaid
flowchart TD
    A["Historical Sales Data"] --> B["Sales Analysis"]
    C["Current Inventory"] --> D["Inventory Evaluation"]
    B --> E["Demand Estimation"]
    D --> F["Stock Availability Analysis"]
    E --> G["Restocking Evaluation"]
    F --> G
    G --> H["Restocking Suggestions"]
```

---

## 🗄️ Database Integration

Quantix uses MySQL as its relational database.

Spring Data JPA provides repository abstractions, while Hibernate handles object-relational mapping.

The application uses JPA annotations to map Java entity classes to database tables.

```java
@Entity
@Table(name = "products")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
}
```

*Illustrative entity snippet.*

---

## ⚙️ Installation and Setup

### Prerequisites

- Java Development Kit (JDK) 21
- MySQL Server
- Maven
- IntelliJ IDEA or another Java IDE
- Postman (for API testing)

### 1. Clone the Repository

```bash
git clone https://github.com/apriyanka02/Quantix-Inventory-Management-System.git
```

### 2. Navigate to the Project

```bash
cd Quantix-Inventory-Management-System
```

### 3. Create the MySQL Database

```sql
CREATE DATABASE quantix_db;
```

### 4. Configure Database Connection

Update `application.properties` with your local database credentials.

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/quantix_db
spring.datasource.username=YOUR_USERNAME
spring.datasource.password=YOUR_PASSWORD
```

Use the additional JPA and application configuration required by your project.

Never commit actual database passwords or secret keys.

### 5. Build the Application

```bash
mvn clean install
```

### 6. Run the Application

```bash
mvn spring-boot:run
```

The application runs at:

```text
http://localhost:8080
```

---

## 🧪 API Testing with Postman

Quantix REST APIs can be tested using Postman.

The project includes the following Postman resources:

- `Quantix_Inventory_Management_API.postman_collection.json`
- `Quantix_Local_Development.postman_environment.json`

Import both files into Postman, select the local development environment, and execute the available API requests.

---

## 📁 Project Structure

```text
Quantix-Inventory-Management-System/
│
├── src/
│   ├── main/
│   │   ├── java/
│   │   │   └── ...
│   │   └── resources/
│   │       ├── static/
│   │       └── application.properties
│   │
│   └── test/
│
├── pom.xml
├── README.md
└── .gitignore
```

*Illustrative structure. Refer to the actual repository for the complete package organization.*

---

## 👩‍💻 Developer

**Apriyanka**

Master of Computer Applications (MCA)  
Java Backend Developer | Spring Boot | REST APIs | MySQL

GitHub: [apriyanka02](https://github.com/apriyanka02)

---

**Quantix – Making Inventory Management More Organized, Visible, and Data-Driven.**
