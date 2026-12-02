Feature: Capture Payment Endpoint

  @idempotency_different_payload
  Scenario: Idempotent capture with different payload
    Given an authorized payment with ID 987 and authorized amount 3000 USD
    When I POST /v1/payments/987/capture with body {"amount":1500,"currency":"USD"} and Idempotency-Key "pqr-987"
    Then the response status is 200
    When I POST the same request with body {"amount":2000,"currency":"USD"} and the same Idempotency-Key "pqr-987"
    Then the response status is 409
    And the response body contains error code "IDEMPOTENCY_KEY_CONFLICT"
