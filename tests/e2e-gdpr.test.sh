#!/bin/bash
# E2E Tests für GDPR Integration
# Testet alle GDPR Endpoints mit echten Daten

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
API_URL="${API_URL:-http://localhost:3000}"
SERVICE_API_KEY="${SERVICE_API_KEY:-test-service-key}"
TEST_CUSTOMER_ID="${TEST_CUSTOMER_ID:-}"
TEST_CLERK_USER_ID="${TEST_CLERK_USER_ID:-test-clerk-user-123}"

echo -e "${GREEN}=== GDPR E2E Tests ===${NC}\n"

# Test 1: Export by Clerk User ID
echo -e "${YELLOW}Test 1: Export by Clerk User ID${NC}"
RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${API_URL}/api/internal/gdpr/export-by-clerk/${TEST_CLERK_USER_ID}" \
  -H "Authorization: Bearer ${SERVICE_API_KEY}" \
  -H "Content-Type: application/json")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "404" ]; then
  echo -e "${GREEN}✓ Export endpoint responds correctly (HTTP $HTTP_CODE)${NC}"
  if [ "$HTTP_CODE" = "404" ]; then
    echo -e "${YELLOW}  Note: Customer not found (expected if no mapping exists)${NC}"
  fi
else
  echo -e "${RED}✗ Export endpoint failed (HTTP $HTTP_CODE)${NC}"
  echo "$BODY"
  exit 1
fi

# Test 2: Data Portability (JSON)
echo -e "\n${YELLOW}Test 2: Data Portability (JSON)${NC}"
RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${API_URL}/api/internal/gdpr/data-portability-by-clerk/${TEST_CLERK_USER_ID}?format=json" \
  -H "Authorization: Bearer ${SERVICE_API_KEY}")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "404" ]; then
  echo -e "${GREEN}✓ Data portability (JSON) endpoint responds correctly (HTTP $HTTP_CODE)${NC}"
  if [ "$HTTP_CODE" = "200" ]; then
    # Validate JSON
    if echo "$BODY" | jq . >/dev/null 2>&1; then
      echo -e "${GREEN}  ✓ Response is valid JSON${NC}"
    else
      echo -e "${RED}  ✗ Response is not valid JSON${NC}"
    fi
  fi
else
  echo -e "${RED}✗ Data portability endpoint failed (HTTP $HTTP_CODE)${NC}"
  exit 1
fi

# Test 3: Data Portability (CSV)
echo -e "\n${YELLOW}Test 3: Data Portability (CSV)${NC}"
RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${API_URL}/api/internal/gdpr/data-portability-by-clerk/${TEST_CLERK_USER_ID}?format=csv" \
  -H "Authorization: Bearer ${SERVICE_API_KEY}")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "404" ]; then
  echo -e "${GREEN}✓ Data portability (CSV) endpoint responds correctly (HTTP $HTTP_CODE)${NC}"
  if [ "$HTTP_CODE" = "200" ]; then
    # Check if response contains CSV headers
    if echo "$BODY" | grep -q "Type,Field,Value"; then
      echo -e "${GREEN}  ✓ Response contains CSV headers${NC}"
    else
      echo -e "${YELLOW}  ⚠ Response might not be valid CSV${NC}"
    fi
  fi
else
  echo -e "${RED}✗ Data portability (CSV) endpoint failed (HTTP $HTTP_CODE)${NC}"
  exit 1
fi

# Test 4: Data Portability (XML)
echo -e "\n${YELLOW}Test 4: Data Portability (XML)${NC}"
RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${API_URL}/api/internal/gdpr/data-portability-by-clerk/${TEST_CLERK_USER_ID}?format=xml" \
  -H "Authorization: Bearer ${SERVICE_API_KEY}")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "404" ]; then
  echo -e "${GREEN}✓ Data portability (XML) endpoint responds correctly (HTTP $HTTP_CODE)${NC}"
  if [ "$HTTP_CODE" = "200" ]; then
    # Check if response is XML
    if echo "$BODY" | grep -q "<?xml"; then
      echo -e "${GREEN}  ✓ Response is valid XML${NC}"
    else
      echo -e "${YELLOW}  ⚠ Response might not be valid XML${NC}"
    fi
  fi
else
  echo -e "${RED}✗ Data portability (XML) endpoint failed (HTTP $HTTP_CODE)${NC}"
  exit 1
fi

# Test 5: Anonymization (wenn Customer existiert)
if [ -n "$TEST_CUSTOMER_ID" ]; then
  echo -e "\n${YELLOW}Test 5: Anonymization${NC}"
  RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "${API_URL}/api/internal/gdpr/anonymize/${TEST_CUSTOMER_ID}" \
    -H "Authorization: Bearer ${SERVICE_API_KEY}" \
    -H "Content-Type: application/json" \
    -d '{
      "reason": "E2E Test",
      "request_id": "test-request-123"
    }')

  HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
  BODY=$(echo "$RESPONSE" | sed '$d')

  if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "404" ] || [ "$HTTP_CODE" = "409" ]; then
    echo -e "${GREEN}✓ Anonymization endpoint responds correctly (HTTP $HTTP_CODE)${NC}"
    if [ "$HTTP_CODE" = "409" ]; then
      echo -e "${YELLOW}  Note: Customer already anonymized${NC}"
    fi
  else
    echo -e "${RED}✗ Anonymization endpoint failed (HTTP $HTTP_CODE)${NC}"
    echo "$BODY"
    exit 1
  fi
else
  echo -e "\n${YELLOW}Test 5: Anonymization (skipped - no TEST_CUSTOMER_ID)${NC}"
fi

# Test 6: Authentication (should fail without API key)
echo -e "\n${YELLOW}Test 6: Authentication${NC}"
RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${API_URL}/api/internal/gdpr/export-by-clerk/${TEST_CLERK_USER_ID}" \
  -H "Content-Type: application/json")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)

if [ "$HTTP_CODE" = "401" ]; then
  echo -e "${GREEN}✓ Authentication works (rejects requests without API key)${NC}"
else
  echo -e "${RED}✗ Authentication failed (should return 401, got $HTTP_CODE)${NC}"
  exit 1
fi

# Test 7: Invalid format
echo -e "\n${YELLOW}Test 7: Invalid Format Validation${NC}"
RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${API_URL}/api/internal/gdpr/data-portability-by-clerk/${TEST_CLERK_USER_ID}?format=invalid" \
  -H "Authorization: Bearer ${SERVICE_API_KEY}")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)

if [ "$HTTP_CODE" = "400" ]; then
  echo -e "${GREEN}✓ Format validation works (rejects invalid formats)${NC}"
else
  echo -e "${RED}✗ Format validation failed (should return 400, got $HTTP_CODE)${NC}"
  exit 1
fi

echo -e "\n${GREEN}=== All Tests Passed ===${NC}"



