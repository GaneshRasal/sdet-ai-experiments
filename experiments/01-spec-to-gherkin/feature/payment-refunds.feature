Feature: Refund Payment API

  @refund_success
  Scenario: Successful refund within remaining balance
    Given a captured payment with 1000 INR remaining refundable
    When I POST /v1/payments/12345/refunds with body {"amount":500,"currency":"INR"} and Idempotency-Key "abc-123"
    Then the response status should be 200 OK
    And the response body should contain the refund details with amount 500 INR

  @refund_exceeds_balance
  Scenario: Refund amount exceeds remaining refundable balance
    Given a captured payment with 300 INR remaining refundable
    When I POST /v1/payments/12345/refunds with body {"amount":500,"currency":"INR"} and Idempotency-Key "def-456"
    Then the response status should be 400 Bad Request
    And the response body should contain an error code indicating insufficient refundable balance

  @refund_zero_amount
  Scenario: Refund amount zero or negative
    Given a captured payment with 500 INR remaining refundable
    When I POST /v1/payments/12345/refunds with body {"amount":0,"currency":"INR"} and Idempotency-Key "ghi-789"
    Then the response status should be 400 Bad Request
    And the response body should contain an error code indicating invalid amount

  @idempotency_repeat
  Scenario: Idempotent refund request with same payload
    Given a captured payment with 1000 INR remaining refundable
    When I POST /v1/payments/12345/refunds with body {"amount":200,"currency":"USD"} and Idempotency-Key "jkl-012"
    Then the response status should be 200 OK
    And the response body should contain the refund details with amount 200 USD
    When I POST the same request again with the same Idempotency-Key "jkl-012"
    Then the response status should be 200 OK
    And the response body should be identical to the first response
