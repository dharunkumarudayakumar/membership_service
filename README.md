# Membership Service

A production-grade microservices-based membership management system that allows businesses to manage their customers and verify membership status for discounts.

## Architecture

The system consists of 5 microservices:

1. **Customer Service** - Create and manage customers for companies
2. **Auth Service** - Handle business login and authentication
3. **Company Service** - Manage company information and customer lists
4. **Validation Service** - Check membership validity for discounts
5. **Notification Service** - Send notifications via Kafka when discounts are applied

## Tech Stack

- **Runtime**: Node.js 18+
- **Database**: MySQL 8.0
- **Message Broker**: Apache Kafka
- **API Framework**: Express.js
- **Authentication**: JWT
- **Validation**: Joi
- **Logging**: Winston
- **Testing**: Jest
- **Containerization**: Docker & Docker Compose

## Quick Start

1. **Prerequisites**
   ```bash
   # Install dependencies
   npm install -g @nestjs/cli
   ```

2. **Environment Setup**
   ```bash
   # Copy environment files
   cp .env.example .env
   # Update database and Kafka configurations
   ```

3. **Database Setup**
   ```bash
   # Start MySQL and Kafka
   docker-compose up -d mysql kafka zookeeper
   
   # Run migrations
   npm run migrate
   ```

4. **Start Services**
   ```bash
   # Start all services
   npm run start:all
   
   # Or start individually
   npm run start:customer
   npm run start:auth
   npm run start:company
   npm run start:validation
   npm run start:notification
   ```

## API Documentation

### Customer Service (Port 3001)
- `POST /customers` - Create customer for company
- `GET /customers/:id` - Get customer details
- `PUT /customers/:id` - Update customer
- `DELETE /customers/:id` - Delete customer

### Auth Service (Port 3002)
- `POST /auth/login` - Business login
- `POST /auth/register` - Business registration
- `POST /auth/refresh` - Refresh token

### Company Service (Port 3003)
- `GET /companies/:id/customers` - Get customers list for company
- `GET /companies/:id` - Get company details
- `PUT /companies/:id` - Update company

### Validation Service (Port 3004)
- `POST /validate` - Check membership validity
- `GET /validate/:customerId/:companyId` - Get validation status

### Notification Service (Port 3005)
- `GET /notifications` - Get notification status
- `POST /notifications/test` - Send test notification

## Development

```bash
# Install dependencies for all services
npm run install:all

# Run tests
npm run test:all

# Run linting
npm run lint:all

# Build all services
npm run build:all
```

## Production Deployment

```bash
# Build Docker images
docker-compose build

# Deploy to production
docker-compose -f docker-compose.prod.yml up -d
```

## Monitoring

- **Health Checks**: Each service exposes `/health` endpoint
- **Metrics**: Prometheus metrics available at `/metrics`
- **Logs**: Centralized logging with Winston
- **Tracing**: Distributed tracing with correlation IDs

## Security

- JWT-based authentication
- Role-based access control
- Input validation and sanitization
- Rate limiting
- CORS configuration
- Environment-based secrets management 