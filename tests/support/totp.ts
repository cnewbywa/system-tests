// What an authenticator app does (RFC 6238 with Keycloak's defaults: SHA-1, 6 digits, 30 s).
import { createHmac } from "node:crypto";
import { expect } from "@playwright/test";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32(text: string): Buffer {
  let bits = "";
  for (const letter of text.replace(/[\s=]/g, "").toUpperCase()) {
    bits += alphabet.indexOf(letter).toString(2).padStart(5, "0");
  }
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
}

const step = () => Math.floor(Date.now() / 30_000);

export function authenticator(secret: string): { code: () => Promise<string> } {
  const key = base32(secret);
  let used = 0;
  return {
    /** A code that has not been given out before: Keycloak accepts each only once. */
    async code() {
      await expect.poll(step, { timeout: 35_000, intervals: [500] }).toBeGreaterThan(used);
      used = step();
      const counter = Buffer.alloc(8);
      counter.writeBigUInt64BE(BigInt(used));
      const mac = createHmac("sha1", key).update(counter).digest();
      const offset = mac.readUInt8(mac.length - 1) & 15;
      return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
    },
  };
}
