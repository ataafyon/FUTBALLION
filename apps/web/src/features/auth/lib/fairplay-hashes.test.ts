import { describe, expect, it } from "vitest";
import { sessionHashes } from "./fairplay-hashes";

const hashes = (address: string | null, device = "device", secret = "test") => sessionHashes(device, address, secret);

describe("oturum özetleri", () => {
  it("IPv4 /24 önekini kullanır ve eşlenmiş IPv6 adresini aynı ağ sayar", () => {
    const network = hashes("192.0.2.1").p_network;
    expect(network).toMatch(/^[a-f0-9]{64}$/);
    expect(hashes("192.0.2.254").p_network).toBe(network);
    expect(hashes("::ffff:192.0.2.1").p_network).toBe(network);
    expect(hashes("192.0.3.1").p_network).not.toBe(network);
  });

  it("IPv6 /48 önekini sıkıştırılmış adreslerde de kullanır", () => {
    const network = hashes("2001:db8::1").p_network;
    expect(network).toMatch(/^[a-f0-9]{64}$/);
    expect(hashes("2001:0db8:0:1::2").p_network).toBe(network);
    expect(hashes("2001:db8:1::2").p_network).not.toBe(network);
  });

  it("geçersiz adresleri atlar ve cihaz özetini gizli anahtarla ayırır", () => {
    expect(hashes("192.0.2.1, 198.51.100.1").p_network).toBeNull();
    expect(hashes(null).p_device).not.toBe(hashes(null, "other").p_device);
    expect(hashes(null).p_device).not.toBe(hashes(null, "device", "other-secret").p_device);
  });
});
