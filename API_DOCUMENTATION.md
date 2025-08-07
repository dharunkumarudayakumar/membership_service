# Membership Service API Documentation

## Overview

The Membership Service is a microservices-based system that allows businesses to manage customer memberships and provide discounts. The system consists of 5 microservices:

1. **Customer Service** (Port 3001) - Customer management
2. **Auth Service** (Port 3002) - Authentication and authorization
3. **Company Service** (Port 3003) - Company and customer list management
4. **Validation Service** (Port 3004) - Membership validation for discounts
5. **Notification Service** (Port 3005) - Email notifications

## Authentication

All API endpoints (except login/register) require authentication using JWT tokens.

**Header Format:**
```
Authorization: Bearer <your-jwt-token>
```

## Customer Service API

### Base URL: `http://localhost:3001/api/customers`

#### Create Customer
```http
POST /api/customers
Authorization: Bearer <token>
Content-Type: application/json

{
  "company_id": 1,
  "email": "customer@example.com",
  "first_name": "John",
  "last_name": "Doe",
  "phone": "+1234567890",
  "membership_start_date": "2024-01-01",
  "membership_end_date": "2024-12-31",
  "discount_percentage": 15.0
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "company_id": 1,
    "email": "customer@example.com",
    "first_name": "John",
    "last_name": "Doe",
    "membership_status": "active",
    "discount_percentage": 15.0
  },
  "message": "Customer created successfully"
}
```

#### Get Customer by ID
```http
GET /api/customers/{id}
Authorization: Bearer <token>
```

#### Get Customers by Company
```http
GET /api/customers/company/{companyId}?page=1&limit=20&status=active&email=search@example.com
Authorization: Bearer <token>
```

#### Update Customer
```http
PUT /api/customers/{id}
Authorization: Bearer <token>
Content-Type: application/json

{
  "first_name": "Jane",
  "discount_percentage": 20.0
}
```

#### Delete Customer
```http
DELETE /api/customers/{id}
Authorization: Bearer <token>
```

#### Search Customers by Email
```http
GET /api/customers/search/email?email=customer@example.com
Authorization: Bearer <token>
```

## Auth Service API

### Base URL: `http://localhost:3002/api/auth`

#### Register Company
```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "Tech Solutions Inc",
  "email": "admin@techsolutions.com",
  "password": "securepassword123",
  "business_type": "Technology",
  "address": "123 Tech Street, Silicon Valley, CA",
  "phone": "+1-555-0123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "company": {
      "id": 1,
      "name": "Tech Solutions Inc",
      "email": "admin@techsolutions.com"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  },
  "message": "Registration successful"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@techsolutions.com",
  "password": "securepassword123"
}
```

#### Refresh Token
```http
POST /api/auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### Get Profile
```http
GET /api/auth/profile
Authorization: Bearer <token>
```

#### Update Profile
```http
PUT /api/auth/profile
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Company Name",
  "business_type": "Retail"
}
```

#### Change Password
```http
POST /api/auth/change-password
Authorization: Bearer <token>
Content-Type: application/json

{
  "currentPassword": "oldpassword",
  "newPassword": "newsecurepassword123"
}
```

#### Verify Token
```http
GET /api/auth/verify
Authorization: Bearer <token>
```

## Company Service API

### Base URL: `http://localhost:3003/api/companies`

#### Get Customers for Company
```http
GET /api/companies/{companyId}/customers?page=1&limit=20&status=active
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "customers": [
      {
        "id": 1,
        "email": "customer@example.com",
        "first_name": "John",
        "last_name": "Doe",
        "membership_status": "active",
        "discount_percentage": 15.0
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 50,
      "totalPages": 3
    }
  }
}
```

#### Get Company Details
```http
GET /api/companies/{companyId}
Authorization: Bearer <token>
```

#### Get Company Statistics
```http
GET /api/companies/{companyId}/stats
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalCustomers": 150,
    "activeCustomers": 120,
    "inactiveCustomers": 20,
    "expiredCustomers": 10,
    "averageDiscount": 12.5,
    "recentCustomers": 15
  }
}
```

#### Search Customers by Email
```http
GET /api/companies/{companyId}/customers/search?email=customer@example.com
Authorization: Bearer <token>
```

## Validation Service API

### Base URL: `http://localhost:3004/api/validate`

#### Validate Membership for Discount
```http
POST /api/validate
Authorization: Bearer <token>
Content-Type: application/json

{
  "customerEmail": "customer@example.com",
  "companyId": 1,
  "transactionAmount": 100.00
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "isValid": true,
    "customer": {
      "id": 1,
      "email": "customer@example.com",
      "first_name": "John",
      "last_name": "Doe",
      "membership_status": "active",
      "discount_percentage": 15.0
    },
    "discountAmount": 15.00,
    "finalAmount": 85.00,
    "message": "Valid membership. Discount of 15% applied."
  }
}
```

#### Quick Validation (for POS systems)
```http
POST /api/validate/quick
Authorization: Bearer <token>
Content-Type: application/json

{
  "customerEmail": "customer@example.com",
  "companyId": 1
}
```

#### Get Validation Status
```http
GET /api/validate/{customerId}/{companyId}
Authorization: Bearer <token>
```

#### Get Validation History
```http
GET /api/validate/{customerId}/{companyId}/history
Authorization: Bearer <token>
```

#### Batch Validation
```http
POST /api/validate/batch
Authorization: Bearer <token>
Content-Type: application/json

{
  "validations": [
    {
      "customerEmail": "customer1@example.com",
      "companyId": 1,
      "transactionAmount": 50.00
    },
    {
      "customerEmail": "customer2@example.com",
      "companyId": 1,
      "transactionAmount": 75.00
    }
  ]
}
```

## Notification Service API

### Base URL: `http://localhost:3005/api/notifications`

#### Get Notification History
```http
GET /api/notifications/history/{customerId}/{companyId}
Authorization: Bearer <token>
```

#### Get Notification Statistics
```http
GET /api/notifications/stats/{companyId}
Authorization: Bearer <token>
```

#### Resend Failed Notifications
```http
POST /api/notifications/resend-failed
Authorization: Bearer <token>
```

#### Send Test Notification
```http
POST /api/notifications/test
Authorization: Bearer <token>
Content-Type: application/json

{
  "email": "test@example.com",
  "companyId": 1
}
```

#### Get Service Status
```http
GET /api/notifications/status
Authorization: Bearer <token>
```

## Health Check Endpoints

All services provide health check endpoints:

- Customer Service: `GET http://localhost:3001/health`
- Auth Service: `GET http://localhost:3002/health`
- Company Service: `GET http://localhost:3003/health`
- Validation Service: `GET http://localhost:3004/health`
- Notification Service: `GET http://localhost:3005/health`

## Error Responses

All endpoints return consistent error responses:

```json
{
  "success": false,
  "error": "Error message",
  "details": [
    {
      "field": "email",
      "message": "Valid email is required",
      "value": "invalid-email"
    }
  ]
}
```

## Rate Limiting

- General endpoints: 100 requests per 15 minutes
- Authentication endpoints: 5 requests per 15 minutes

## Kafka Topics

The system uses the following Kafka topics for event-driven communication:

- `discount-applied` - When a discount is applied to a customer
- `membership-created` - When a new membership is created
- `membership-expired` - When a membership expires
- `customer-updated` - When customer information is updated

## Environment Variables

Key environment variables for configuration:

```bash
# Database
DB_HOST=localhost
DB_PORT=3306
DB_NAME=membership_db
DB_USER=membership_user
DB_PASSWORD=membership_password

# JWT
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=24h

# Kafka
KAFKA_BROKERS=localhost:9092

# SMTP (for notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

## Testing the API

### 1. Register a Company
```bash
curl -X POST http://localhost:3002/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Company",
    "email": "admin@testcompany.com",
    "password": "password123"
  }'
```

### 2. Login and Get Token
```bash
curl -X POST http://localhost:3002/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@testcompany.com",
    "password": "password123"
  }'
```

### 3. Create a Customer
```bash
curl -X POST http://localhost:3001/api/customers \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "company_id": 1,
    "email": "customer@example.com",
    "first_name": "John",
    "last_name": "Doe",
    "discount_percentage": 15.0
  }'
```

### 4. Validate Membership
```bash
curl -X POST http://localhost:3004/api/validate \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "customerEmail": "customer@example.com",
    "companyId": 1,
    "transactionAmount": 100.00
  }'
```

## Security Considerations

1. **JWT Tokens**: Use strong secrets and appropriate expiration times
2. **Rate Limiting**: Implemented to prevent abuse
3. **Input Validation**: All inputs are validated using express-validator
4. **CORS**: Configured to allow only trusted origins
5. **Helmet**: Security headers are automatically added
6. **Password Hashing**: Passwords are hashed using bcrypt
7. **SQL Injection Protection**: Using parameterized queries

## Monitoring and Logging

- All services use Winston for structured logging
- Health check endpoints for monitoring
- Error tracking and logging
- Request/response logging with Morgan
- Database query logging
- Kafka message logging 