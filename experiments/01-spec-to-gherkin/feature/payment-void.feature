Feature: Void Payment Endpoint

  @void_authorized_no_capture
  Scenario: Void a payment that is authorized and has no captures
    Given a payment with id "123" has status "authorized" and no captures
    When I POST /v1/payments/123/void with body {"reason":"duplicate"} and Idempotency-Key "abc-123"
    Then the response status is 200
    And the response body contains {"status":"voided","reason":"duplicate"}

  @void_authorized_with_capture
  Scenario: Attempt to void a payment that has already been captured
    Given a payment with id "124" has status "captured"
    When I POST /v1/payments/124/void with body {} and Idempotency-Key "def-456"
    Then the response status is 400
    And the response body contains an error message indicating void is not allowed

  @void_already_voided
  Scenario: Attempt to void a payment that has already been voided
    Given a payment with id "125" has status "voided"
    When I POST /v1/payments/125/void with body {} and Idempotency-Key "ghi-789"
    Then the response status is 400
    And the response body contains an error message indicating payment is already voided

  @void_idempotency
  Scenario: Idempotent void request with same payload and key
    Given a payment with id "126" has status "authorized"
    When I POST /v1/payments/126/void with body {"reason":"test"} and Idempotency-Key "jkl-012"
    Then the response status is 200
    When I POST /v1/payments/126/void again with the same body and Idempotency-Key "jkl-012"
    Then the response status is 200
    And the response body is identical to the first response

  @void_missing_idempotency
  Scenario: Void request without Idempotency-Key header
    Given a payment with id "127" has status "authorized"
    When I POST /v1/payments/127/void with body {} and no Idempotency-Key header
    Then the response status is 400
    And the response body contains an error message indicating missing Idempotency-Key
