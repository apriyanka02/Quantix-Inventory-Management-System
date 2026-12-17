package com.quantix.inventory.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class PageViewController {

    @GetMapping("/warehouses")
    public String warehousesPage() {
        return "forward:/warehouses.html";
    }

    @GetMapping("/stock-movements")
    public String stockMovementsPage() {
        return "forward:/stock-movements.html";
    }
}

