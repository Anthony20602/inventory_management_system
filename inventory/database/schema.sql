-- ============================================
-- ASPIRE INVENTORY MANAGEMENT SYSTEM
-- Database Schema
-- ============================================

-- Create Database
CREATE DATABASE IF NOT EXISTS aspire_inventory;
USE aspire_inventory;

-- Drop existing tables
DROP TABLE IF EXISTS inventory_items;
DROP TABLE IF EXISTS categories;

-- ============================================
-- Table: categories
-- ============================================
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Table: inventory_items
-- ============================================
CREATE TABLE inventory_items (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    quantity INT NOT NULL DEFAULT 0,
    category_id INT NOT NULL,
    status ENUM('inStock', 'lowStock', 'ordered', 'discontinued') NOT NULL DEFAULT 'inStock',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
    INDEX idx_status (status),
    INDEX idx_category (category_id),
    INDEX idx_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Seed Data: Categories
-- ============================================
INSERT INTO categories (name, description) VALUES
('Electronics', 'Electronic devices and accessories'),
('Furniture', 'Office and home furniture'),
('Stationery', 'Office supplies and stationery items'),
('Hardware', 'Computer hardware and components'),
('Accessories', 'Various accessories and peripherals');

-- ============================================
-- Seed Data: Inventory Items
-- ============================================
INSERT INTO inventory_items (id, name, quantity, category_id, status) VALUES
('INV-001', 'Wireless Keyboard', 42, 1, 'inStock'),
('INV-002', 'Office Chair', 5, 2, 'lowStock'),
('INV-003', 'USB-C Hub', 0, 1, 'ordered'),
('INV-004', 'Notebook (A5)', 120, 3, 'inStock'),
('INV-005', 'Standing Desk', 3, 2, 'lowStock'),
('INV-006', 'CRT Monitor', 0, 1, 'discontinued'),
('INV-007', 'Wireless Mouse', 65, 1, 'inStock'),
('INV-008', 'Ergonomic Chair', 8, 2, 'inStock'),
('INV-009', 'Ballpoint Pen (Blue)', 250, 3, 'inStock'),
('INV-010', 'HDMI Cable (2m)', 15, 5, 'inStock'),
('INV-011', 'Laptop Stand', 12, 5, 'inStock'),
('INV-012', 'Desk Lamp', 7, 2, 'lowStock'),
('INV-013', 'External SSD 1TB', 0, 4, 'ordered'),
('INV-014', 'Whiteboard Markers', 88, 3, 'inStock'),
('INV-015', 'Monitor Arm', 4, 5, 'lowStock');

-- ============================================
-- Table: users  (role-based access control)
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('admin', 'manager', 'viewer') NOT NULL DEFAULT 'viewer',
    full_name     VARCHAR(100) NOT NULL DEFAULT '',
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Table: audit_log
-- ============================================
CREATE TABLE IF NOT EXISTS audit_log (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT          DEFAULT NULL,
    username   VARCHAR(50)  NOT NULL DEFAULT 'system',
    action     ENUM('create', 'update', 'delete') NOT NULL,
    item_id    VARCHAR(50),
    item_name  VARCHAR(255),
    details    TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_audit_created (created_at),
    INDEX idx_audit_action  (action)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- NOTE: Default users are created by visiting:
--   http://localhost/aspire_project/seed-users.php
