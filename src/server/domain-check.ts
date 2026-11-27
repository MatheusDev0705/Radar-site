import "server-only";
import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { isPublicAddress } from "@/lib/net";
import { socialName } from "@/lib/site-class";

/** Resolve o nome e recusa endereços internos na própria conexão. */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 4);
    if (addresses.length === 0 || addresses.some((a) => !isPublicAddress(a.address))) {
      return callback(new Error("endereço não permitido"), "", 4);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

interface Head {
  status: number;
  location?: string;
  type: string;
}

function request(url: URL, signal: AbortSignal): Promise<Head> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(
      url,
      {
        lookup: safeLookup,
        signal,
        headers: { "user-agent": "Radar/0.1 (verificacao de site)", accept: "text/html" },
      },
      (response) => {
        // Só o cabeçalho interessa; o corpo não é baixado.
        resolve({
          status: response.statusCode ?? 0,
          location: response.headers.location,
          type: response.headers["content-type"] ?? "",
        });
        response.destroy();
      },
    );
    req.on("error", reject);
  });
}

async function opens(start: string, signal: AbortSignal): Promise<boolean> {
  let url = new URL(start);
  for (let hop = 0; hop < 4; hop++) {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (!/^https?:$/.test(url.protocol) || url.port || isIP(host)) return false;
    if (socialName(url)) return false;
    const head = await request(url, signal);
    if (head.status >= 300 && head.status < 400 && head.location) {
      url = new URL(head.location, url);
      continue;
    }
    return head.status >= 200 && head.status < 300 && head.type.includes("text/html");
  }
  return false;
}

/** O domínio abre um site? Tenta https e depois http, com tempo curto. */
export async function domainOpensSite(domain: string, timeoutMs = 5000): Promise<boolean> {
  for (const protocol of ["https", "http"]) {
    try {
      if (await opens(`${protocol}://${domain}/`, AbortSignal.timeout(timeoutMs))) return true;
    } catch {
      // Falha de conexão: tenta o próximo protocolo.
    }
  }
  return false;
}
