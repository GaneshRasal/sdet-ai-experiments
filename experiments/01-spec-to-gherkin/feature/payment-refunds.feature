Feature: Refund Payment API

  @valid_refund
  Scenario: Successful refund with valid amount
    Given a captured payment with remaining refundable balance of 5000 INR
    When I POST /v1/payments/12345/refunds with body {"amount":3000,"currency":"INR"} and Idempotency-Key "abc-123"
    Then the response status should be 200 OK
    And the response body should contain the refund details

  @invalid_amount_zero
  Scenario: Refund with zero amount
    Given a captured payment with remaining refundable balance of 5000 INR
    When I POST /v1/payments/12345/refunds with body {"amount":0,"currency":"USD"} and Idempotency-Key "def-456"
    Then the response status should be 400 Bad Request

  @exceed_balance
  Scenario: Refund amount exceeds remaining balance
    Given a captured payment with remaining refundable balance of 2000 INR
    When I POST /v1/payments/12345/refunds with body {"amount":2500,"currency":"INR"} and Idempotency-Key "ghi-789"
    Then the response status should be 400 Bad Request

  @idempotency_same_payload
  Scenario: Idempotent request with same payload
    Given a successful refund was created with Idempotency-Key "xyz-001"
    When I POST /v1/payments/12345/refunds with body {"amount":1000,"currency":"USD"} and Idempotency-Key "xyz-001"
    Then the response status should be 200 OK
    And the response body should be identical to the original refund response

  @missing_idempotency_key
  Scenario: Missing Idempotency-Key header
    Given a captured payment with remaining refundable balance of 5000 INR
    When I POST /v1/payments/12345/refunds with body {"amount":1000,"currency":"USD"} without Idempotency-Key header
    Then the response status should be 400 Bad Request
