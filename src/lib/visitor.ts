/**
 * Robôs, geradores de miniatura e ferramentas automáticas. O WhatsApp busca a
 * página com um agente que começa por "WhatsApp/" para montar a prévia do link.
 */
const BOTS =
  /^whatsapp\/|bot\b|bot[\/;)-]|crawl|spider|slurp|facebookexternalhit|facebot|meta-externalagent|telegrambot|twitterbot|linkedinbot|discordbot|slackbot|slack-imgproxy|skypeuripreview|embedly|bingpreview|google-inspectiontool|googleother|mediapartners|apis-google|headless|phantomjs|lighthouse|pagespeed|pingdom|uptime|monitor|curl\/|wget\/|python|libwww|httpclient|okhttp|axios|node-fetch|undici|^node$|go-http-client|^java\/|postman|scrapy/i;

export function isBot(userAgent: string | null): boolean {
  const agent = userAgent?.trim() ?? "";
  return agent.length < 20 || BOTS.test(agent);
}

export type Device = "celular" | "tablet" | "computador";

export function deviceOf(userAgent: string): Device {
  if (/ipad|tablet|android(?!.*mobile)/i.test(userAgent)) return "tablet";
  return /mobi|iphone|ipod|android/i.test(userAgent) ? "celular" : "computador";
}
