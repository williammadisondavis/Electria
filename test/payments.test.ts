import assert from "node:assert/strict";
import test from "node:test";
import { paymentGatewayLabel, simulateTestPayment } from "../lib/payments";

test("simulated gateway has explicit label and a test-only success card", () => {
  assert.equal(paymentGatewayLabel, "Simulated test gateway");
  assert.equal(simulateTestPayment("4242 4242 4242 4242"), "succeeded");
  assert.equal(simulateTestPayment("4000 0000 0000 0002"), "failed");
  assert.throws(() => simulateTestPayment("123"), RangeError);
});
