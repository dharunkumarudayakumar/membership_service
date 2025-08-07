#!/bin/bash

# Membership Service Quick Start Script
# This script helps you set up and run the membership service

set -e

echo "🚀 Membership Service Quick Start"
echo "=================================="

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Prerequisites check passed"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp env.example .env
    echo "✅ .env file created. Please update it with your configuration."
else
    echo "✅ .env file already exists"
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Install dependencies for all services
echo "📦 Installing dependencies for all microservices..."
npm run install:all

# Start infrastructure services
echo "🐳 Starting infrastructure services (MySQL, Kafka, Zookeeper)..."
docker-compose up -d mysql kafka zookeeper

# Wait for MySQL to be ready
echo "⏳ Waiting for MySQL to be ready..."
sleep 30

# Run database migrations
echo "🗄️  Running database migrations..."
npm run migrate

# Build all services
echo "🔨 Building all microservices..."
npm run build:all

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Update the .env file with your configuration"
echo "2. Start all services: npm run start:all"
echo "3. Or start services individually:"
echo "   - Customer Service: npm run start:customer"
echo "   - Auth Service: npm run start:auth"
echo "   - Company Service: npm run start:company"
echo "   - Validation Service: npm run start:validation"
echo "   - Notification Service: npm run start:notification"
echo ""
echo "4. Test the API using the examples in API_DOCUMENTATION.md"
echo ""
echo "Services will be available at:"
echo "- Customer Service: http://localhost:3001"
echo "- Auth Service: http://localhost:3002"
echo "- Company Service: http://localhost:3003"
echo "- Validation Service: http://localhost:3004"
echo "- Notification Service: http://localhost:3005"
echo ""
echo "Health checks:"
echo "- http://localhost:3001/health"
echo "- http://localhost:3002/health"
echo "- http://localhost:3003/health"
echo "- http://localhost:3004/health"
echo "- http://localhost:3005/health"
echo ""
echo "To stop all services:"
echo "docker-compose down"
echo ""
echo "Happy coding! 🎊" 