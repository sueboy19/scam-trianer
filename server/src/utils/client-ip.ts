import type { Request, Response, NextFunction } from 'express';
import ipaddr from 'ipaddr.js';

/** Cloudflare 用來帶真實 visitor IP 的標頭；Traefik 不會修改也不會移除它。 */
const CLIENT_IP_HEADER = 'cf-connecting-ip';

type CidrRange = [ipaddr.IPv4 | ipaddr.IPv6, number];

/**
 * 解析信任的代理網段（CIDR，逗號分隔），例如 Cloudflare 公布的 IP 網段。
 * 沒設定時回傳 null，代表這個機制未啟用。
 */
export function parseTrustedProxies(raw: string | undefined): CidrRange[] | null {
  const ranges: CidrRange[] = [];
  for (const cidr of (raw ?? '').split(',').map((part) => part.trim()).filter(Boolean)) {
    try {
      ranges.push(ipaddr.parseCIDR(cidr));
    } catch {
      console.warn(`[client-ip] 忽略格式錯誤的網段：${cidr}`);
    }
  }
  return ranges.length > 0 ? ranges : null;
}

/** ip 是否落在任一信任網段內（IPv4-mapped 的 IPv6 位址會以對應的 IPv4 比對）。 */
function isTrustedProxy(ip: string, ranges: CidrRange[]): boolean {
  if (!ipaddr.isValid(ip)) return false;
  const addr = ipaddr.process(ip);
  return ranges.some(([network, bits]) => {
    // match() 不接受不同位址家族，先比對種類再做轉型
    if (addr.kind() === 'ipv4' && network.kind() === 'ipv4') {
      return (addr as ipaddr.IPv4).match(network as ipaddr.IPv4, bits);
    }
    if (addr.kind() === 'ipv6' && network.kind() === 'ipv6') {
      return (addr as ipaddr.IPv6).match(network as ipaddr.IPv6, bits);
    }
    return false;
  });
}

/**
 * 還原真實 client IP。
 *
 * Cloudflare 把 visitor IP 放在 CF-Connecting-IP，Traefik 原樣轉送，直接讀它即可，
 * 不需要設定 Traefik，也不需要多層代理信任。
 *
 * 但只有「請求確實經過 Cloudflare」時才能信任這個標頭——直接連到伺服器的人可以自己塞一個。
 * 所以先檢查 Traefik 看到的對端（X-Forwarded-For 最右邊的值，由 Traefik 寫上，外界無法偽造）
 * 是否落在信任網段內，通過才把 X-Forwarded-For / X-Real-Ip 換成這個真實 IP。
 * 之後的速率限制與 Better Auth 都讀單一值的 X-Forwarded-For，不必再做任何設定。
 *
 * ranges 為 null（未設 TRUSTED_PROXIES）時不做任何事，維持反向代理送來的 X-Forwarded-For。
 */
export function resolveClientIp(ranges: CidrRange[] | null) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (ranges) {
      const raw = req.headers[CLIENT_IP_HEADER];
      const claimed = (Array.isArray(raw) ? raw[0] : raw)?.trim();
      const peer = String(req.headers['x-forwarded-for'] ?? '').split(',').pop()?.trim() || req.socket.remoteAddress || '';
      if (claimed && ipaddr.isValid(claimed) && isTrustedProxy(peer, ranges)) {
        const clientIp = ipaddr.process(claimed).toString();
        req.headers['x-forwarded-for'] = clientIp;
        req.headers['x-real-ip'] = clientIp;
      }
    }
    next();
  };
}
