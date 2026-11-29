// Short load check: the thresholds are the service-level objectives.
import { check, sleep } from "k6";
import http from "k6/http";
import type { Options } from "k6/options";

const baseUrl = __ENV.BASE_URL || "http://127.0.0.1:8080";

export const options: Options = {
  vus: 5,
  duration: "15s",
  thresholds: {
    http_req_duration: ["p(95)<300"],
    http_req_failed: ["rate==0"],
    checks: ["rate==1"],
  },
};

export default function (): void {
  const response = http.get(`${baseUrl}/hello`);
  check(response, { "status is 200": (r) => r.status === 200 });
  sleep(1);
}
