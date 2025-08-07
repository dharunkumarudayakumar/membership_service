-- Membership Service Database Schema
-- This script initializes the database with all required tables

USE membership_db;

-- Companies table
CREATE TABLE IF NOT EXISTS companies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    business_type VARCHAR(100),
    address TEXT,
    phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_name (name)
);

-- Customers table
CREATE TABLE IF NOT EXISTS customers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    email VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    membership_status ENUM('active', 'inactive', 'expired') DEFAULT 'active',
    membership_start_date DATE,
    membership_end_date DATE,
    discount_percentage DECIMAL(5,2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    UNIQUE KEY unique_company_email (company_id, email),
    INDEX idx_email (email),
    INDEX idx_company_id (company_id),
    INDEX idx_membership_status (membership_status)
);

-- Membership transactions table
CREATE TABLE IF NOT EXISTS membership_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    company_id INT NOT NULL,
    transaction_type ENUM('discount_applied', 'membership_created', 'membership_renewed', 'membership_expired') NOT NULL,
    amount DECIMAL(10,2),
    discount_amount DECIMAL(10,2),
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    description TEXT,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    INDEX idx_customer_id (customer_id),
    INDEX idx_company_id (company_id),
    INDEX idx_transaction_date (transaction_date)
);

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    company_id INT NOT NULL,
    notification_type ENUM('discount_applied', 'membership_expiring', 'membership_expired', 'welcome') NOT NULL,
    email VARCHAR(255) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status ENUM('pending', 'sent', 'failed') DEFAULT 'pending',
    sent_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    INDEX idx_customer_id (customer_id),
    INDEX idx_company_id (company_id),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at)
);

-- API tokens table for service-to-service communication
CREATE TABLE IF NOT EXISTS api_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    service_name VARCHAR(100) NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NULL,
    INDEX idx_service_name (service_name),
    INDEX idx_is_active (is_active)
);

-- Insert sample data for testing
INSERT INTO companies (name, email, password_hash, business_type, address, phone) VALUES
('Tech Solutions Inc', 'admin@techsolutions.com', '$2b$10$rQZ8K9vX2mN3pL4qR5sT6uV7wX8yZ9aA0bB1cC2dE3fF4gG5hH6iI7jJ8kK9lL0mM1nN2oO3pP4qQ5rR6sS7tT8uU9vV0wW1xX2yY3zZ', 'Technology', '123 Tech Street, Silicon Valley, CA', '+1-555-0123'),
('Fashion Boutique', 'manager@fashionboutique.com', '$2b$10$rQZ8K9vX2mN3pL4qR5sT6uV7wX8yZ9aA0bB1cC2dE3fF4gG5hH6iI7jJ8kK9lL0mM1nN2oO3pP4qQ5rR6sS7tT8uU9vV0wW1xX2yY3zZ', 'Retail', '456 Fashion Ave, New York, NY', '+1-555-0456'),
('Coffee Corner', 'owner@coffeecorner.com', '$2b$10$rQZ8K9vX2mN3pL4qR5sT6uV7wX8yZ9aA0bB1cC2dE3fF4gG5hH6iI7jJ8kK9lL0mM1nN2oO3pP4qQ5rR6sS7tT8uU9vV0wW1xX2yY3zZ', 'Food & Beverage', '789 Coffee Lane, Seattle, WA', '+1-555-0789');

-- Insert sample customers
INSERT INTO customers (company_id, email, first_name, last_name, phone, membership_status, membership_start_date, membership_end_date, discount_percentage) VALUES
(1, 'john.doe@email.com', 'John', 'Doe', '+1-555-0001', 'active', '2024-01-01', '2024-12-31', 15.00),
(1, 'jane.smith@email.com', 'Jane', 'Smith', '+1-555-0002', 'active', '2024-01-15', '2024-12-31', 20.00),
(2, 'alice.johnson@email.com', 'Alice', 'Johnson', '+1-555-0003', 'active', '2024-02-01', '2024-12-31', 10.00),
(2, 'bob.wilson@email.com', 'Bob', 'Wilson', '+1-555-0004', 'expired', '2023-01-01', '2023-12-31', 15.00),
(3, 'carol.brown@email.com', 'Carol', 'Brown', '+1-555-0005', 'active', '2024-03-01', '2024-12-31', 25.00);

-- Insert sample API tokens
INSERT INTO api_tokens (service_name, token_hash, expires_at) VALUES
('customer-service', '$2b$10$rQZ8K9vX2mN3pL4qR5sT6uV7wX8yZ9aA0bB1cC2dE3fF4gG5hH6iI7jJ8kK9lL0mM1nN2oO3pP4qQ5rR6sS7tT8uU9vV0wW1xX2yY3zZ', '2025-12-31 23:59:59'),
('auth-service', '$2b$10$rQZ8K9vX2mN3pL4qR5sT6uV7wX8yZ9aA0bB1cC2dE3fF4gG5hH6iI7jJ8kK9lL0mM1nN2oO3pP4qQ5rR6sS7tT8uU9vV0wW1xX2yY3zZ', '2025-12-31 23:59:59'),
('company-service', '$2b$10$rQZ8K9vX2mN3pL4qR5sT6uV7wX8yZ9aA0bB1cC2dE3fF4gG5hH6iI7jJ8kK9lL0mM1nN2oO3pP4qQ5rR6sS7tT8uU9vV0wW1xX2yY3zZ', '2025-12-31 23:59:59'),
('validation-service', '$2b$10$rQZ8K9vX2mN3pL4qR5sT6uV7wX8yZ9aA0bB1cC2dE3fF4gG5hH6iI7jJ8kK9lL0mM1nN2oO3pP4qQ5rR6sS7tT8uU9vV0wW1xX2yY3zZ', '2025-12-31 23:59:59'),
('notification-service', '$2b$10$rQZ8K9vX2mN3pL4qR5sT6uV7wX8yZ9aA0bB1cC2dE3fF4gG5hH6iI7jJ8kK9lL0mM1nN2oO3pP4qQ5rR6sS7tT8uU9vV0wW1xX2yY3zZ', '2025-12-31 23:59:59'); 