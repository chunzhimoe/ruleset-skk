const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../config/clash-party-ct-uk.js"), "utf8");
const main = vm.runInNewContext(source + "\nmain");
const override = (profile) => JSON.parse(JSON.stringify(main(structuredClone(profile))));
const outbound = "CT-UK · USB 4G";
const customHost = "na.gateway.spring.citi.com";
const processMatch = String.raw`PROCESS-NAME-REGEX,(?i)^(Claude( Helper( \x28(GPU|Plugin|Renderer)\x29)?)?|claude-ios-sim)$`;
const pathMatch = "PROCESS-PATH-REGEX,(?i)(^|/)Claude[.]app/Contents/";
const loopback = (process) => `AND,((${process}),(OR,((IP-CIDR,127.0.0.0/8,no-resolve),(IP-CIDR6,::1/128,no-resolve)))),DIRECT`;
const proxyDns = "https://1.1.1.1/dns-query#feth50";
const blockUdp = (selector) => `AND,((NETWORK,UDP),(${selector})),REJECT`;
const usbRoute = (selector) => [blockUdp(selector), `${selector},${outbound}`];
const ntpSelector = "AND,((NETWORK,UDP),(DST-PORT,123))";
const ntpOutbound = `${outbound} · NTP`;
const telemetry = "claude-code-telemetry";
const claudeSuffixes = [
  "clau.de", "claudemcpclient.com", "claudemcpcontent.com",
  "anthropic.com.cdn.cloudflare.net", "servd-anthropic-website.b-cdn.net",
  "anthropic.auth0.com", "anthropic-com.ghost.io",
  "sentry.io", "statsigapi.net", "browser-intake-us5-datadoghq.com",
  "intercom.io", "intercomcdn.com", "cdn.usefathom.com", "maps.googleapis.com",
  "withpersona.com", "frompersona.com"
];
const existingAI = {
  type: "http", behavior: "classical", url: "https://example.test/custom-ai.txt"
};
const input = {
  rules: [
    "DOMAIN,blocked.test,REJECT",
    "RULE-SET,claude,Claude",
    "RULE-SET,grok,Grok",
    "RULE-SET,lancidr,DIRECT",
    "RULE-SET,google,Google",
    `DOMAIN,${customHost},DIRECT`,
    "DOMAIN-SUFFIX,citi.com,DIRECT",
    "GEOIP,CN,DIRECT",
    "MATCH,Other"
  ],
  "rule-providers": {
    claude: { type: "file", behavior: "classical", path: "./claude.txt" },
    grok: { type: "file", behavior: "classical", path: "./grok.txt" },
    ai_non_ip: existingAI
  },
  dns: {
    enable: true,
    nameserver: ["system"],
    "nameserver-policy": { "+.example.test": "system" }
  }
};
const result = override(input);
const processPattern = new RegExp(processMatch.split(",")[1].slice(4), "i");
for (const name of ["Claude", "Claude Helper", "Claude Helper (GPU)", "Claude Helper (Plugin)", "Claude Helper (Renderer)", "claude-ios-sim"]) {
  assert.match(name, processPattern);
}
for (const name of ["codex", "Claude Code URL Handler", "other-claude", "Claude Helper (Other)"]) {
  assert.doesNotMatch(name, processPattern);
}

assert.deepEqual(result.rules, [
  `${ntpSelector},${ntpOutbound}`,
  ...[
    processMatch, pathMatch,
    "PROCESS-PATH-REGEX,(?i)(^|/)Antigravity[.]app/Contents/", "PROCESS-NAME,agy"
  ].flatMap((process) => [loopback(process), ...usbRoute(process)]),
  ...[
    customHost, "google.com", "www.google.com", "antigravity-unleash.goog",
    "cloudcode-pa.googleapis.com", "daily-cloudcode-pa.googleapis.com",
    "daily-cloudcode-pa.sandbox.googleapis.com", "businessaicode.googleapis.com",
    "businessaicode.us.rep.googleapis.com", "businessaicode.eu.rep.googleapis.com",
    "businessaicode.mtls.googleapis.com"
  ].flatMap((host) => usbRoute(`DOMAIN,${host}`)),
  ...["claude.ai", "claude.com", "claudeusercontent.com", "anthropic.com", "antigravity.google", ...claudeSuffixes]
    .flatMap((host) => usbRoute(`DOMAIN-SUFFIX,${host}`)),
  ...usbRoute(`RULE-SET,${telemetry}`),
  "DOMAIN,blocked.test,REJECT",
  blockUdp("RULE-SET,claude"),
  `RULE-SET,claude,${outbound}`,
  blockUdp("RULE-SET,grok"),
  `RULE-SET,grok,${outbound}`,
  blockUdp("RULE-SET,ai_non_ip"),
  `RULE-SET,ai_non_ip,${outbound}`,
  blockUdp("RULE-SET,apple_intelligence_non_ip"),
  `RULE-SET,apple_intelligence_non_ip,${outbound}`,
  blockUdp("IP-CIDR,160.79.104.0/21,no-resolve"),
  `IP-CIDR,160.79.104.0/21,${outbound},no-resolve`,
  "IP-CIDR6,2607:6bc0::/32,REJECT,no-resolve",
  blockUdp("IP-ASN,399358,no-resolve"),
  `IP-ASN,399358,${outbound},no-resolve`,
  "RULE-SET,lancidr,DIRECT",
  "RULE-SET,google,Google",
  "DOMAIN-SUFFIX,citi.com,DIRECT",
  blockUdp("RULE-SET,ai_ip"),
  `RULE-SET,ai_ip,${outbound}`,
  "GEOIP,CN,DIRECT",
  "MATCH,Other"
]);
assert.deepEqual(result["rule-providers"].ai_non_ip, existingAI);
assert.deepEqual(result["rule-providers"].claude, input["rule-providers"].claude);
assert.deepEqual(result["rule-providers"][telemetry], {
  type: "inline", behavior: "classical",
  payload: ["DOMAIN-KEYWORD,datadog", "DOMAIN-KEYWORD,sentry", "DOMAIN-KEYWORD,sift"]
});
assert.equal(result["rule-providers"].ai_ip.url, "https://ruleset.skk.moe/Clash/ip/ai.txt");
assert.equal(result["rule-providers"].ai_ip.interval, 43200);
assert.equal(result["rule-providers"].apple_intelligence_non_ip.interval, 43200);
assert.equal(result.proxies[0].type, "direct");
assert.equal(result.proxies[0]["interface-name"], "feth50");
assert.equal(result.proxies[0].udp, false);
assert.deepEqual(result.dns.nameserver, input.dns.nameserver);
assert.equal(result.dns["nameserver-policy"]["+.example.test"], "system");
assert.equal(result.dns["nameserver-policy"][customHost], proxyDns);
assert.equal(result.dns["nameserver-policy"]["+.claude.ai"], proxyDns);
assert.equal(result.dns["nameserver-policy"]["+.claude.com"], proxyDns);
assert.equal(result.dns["nameserver-policy"]["+.claudeusercontent.com"], proxyDns);
assert.equal(result.dns["nameserver-policy"]["+.anthropic.com"], proxyDns);
for (const domain of claudeSuffixes) {
  assert.equal(result.dns["nameserver-policy"][`+.${domain}`], proxyDns);
}
assert.equal(result.dns["nameserver-policy"][`rule-set:${telemetry}`], proxyDns);
assert.equal(result.dns["nameserver-policy"]["+.citi.com"], undefined);
assert.equal(result.dns["nameserver-policy"]["rule-set:claude"], proxyDns);
assert.equal(result.dns["nameserver-policy"]["rule-set:grok"], proxyDns);
assert.equal(result.dns["nameserver-policy"]["rule-set:ai_ip"], undefined);
assert.equal(result.dns["direct-nameserver-follow-policy"], undefined);
assert.deepEqual(override(result), result);

const secondSource = fs.readFileSync(path.join(__dirname, "../config/clash-party-ufi2.js"), "utf8");
const secondMain = vm.runInNewContext(secondSource + "\nmain");
const secondOverride = (profile) => JSON.parse(JSON.stringify(secondMain(structuredClone(profile))));
const second = secondOverride(input);
const secondOutbound = "CT-UK · UFI 2";
const secondDns = "https://1.1.1.1/dns-query#feth52";
assert.deepEqual(second.proxies, [
  { name: secondOutbound, type: "direct", "interface-name": "feth52", "ip-version": "ipv4", udp: false },
  { name: `${secondOutbound} · NTP`, type: "direct", "interface-name": "feth52", "ip-version": "ipv4", udp: true }
]);
assert.deepEqual(second["rule-providers"], result["rule-providers"]);
assert.deepEqual(second.dns.nameserver, input.dns.nameserver);

const googleRule = second.rules.indexOf("RULE-SET,google,Google");
assert(googleRule >= 0);
for (const selector of [
  "DOMAIN,google.com",
  "DOMAIN,www.google.com",
  "DOMAIN-SUFFIX,antigravity.google",
  "DOMAIN,cloudcode-pa.googleapis.com",
  "DOMAIN,businessaicode.eu.rep.googleapis.com",
  "PROCESS-PATH-REGEX,(?i)(^|/)Antigravity[.]app/Contents/",
  "PROCESS-NAME,agy",
  "RULE-SET,claude",
  "RULE-SET,grok",
  "RULE-SET,ai_non_ip"
]) {
  const position = second.rules.indexOf(`${selector},${secondOutbound}`);
  assert(position > 0 && position < googleRule, selector);
  assert.equal(second.rules[position - 1], blockUdp(selector));
}
assert(second.rules.includes(`RULE-SET,ai_ip,${secondOutbound}`));
for (const host of [
  "google.com", "www.google.com", "+.antigravity.google", "antigravity-unleash.goog",
  "cloudcode-pa.googleapis.com", "rule-set:claude", "rule-set:ai_non_ip", customHost
]) {
  assert.equal(second.dns["nameserver-policy"][host], secondDns);
}
for (const host of [
  "+.google.com", "+.googleapis.com", "mail.google.com", "drive.google.com", "accounts.google.com", "rule-set:google"
]) {
  assert.equal(second.dns["nameserver-policy"][host], undefined);
}
assert(!second.rules.includes(`DOMAIN-SUFFIX,google.com,${secondOutbound}`));
assert.equal(second.dns["nameserver-policy"]["+.example.test"], "system");
const secondPolicies = Object.fromEntries(Object.entries(second.dns["nameserver-policy"])
  .map(([key, value]) => [key, value === secondDns ? proxyDns : value]));
assert.deepEqual({
  ...second,
  proxies: second.proxies.map((proxy) => ({
    ...proxy, name: proxy.name.replace(secondOutbound, outbound), "interface-name": "feth50"
  })),
  rules: second.rules.map((rule) => rule.replace(`,${secondOutbound}`, `,${outbound}`)),
  dns: { ...second.dns, "nameserver-policy": secondPolicies }
}, result);
assert.deepEqual(secondOverride(second), second);

const directDnsInput = structuredClone(input);
directDnsInput.dns["direct-nameserver"] = ["https://223.6.6.6/dns-query"];
directDnsInput.dns["direct-nameserver-follow-policy"] = false;
for (const apply of [override, secondOverride]) {
  const { dns } = apply(directDnsInput);
  assert.equal(dns["direct-nameserver-follow-policy"], true);
  assert.deepEqual(dns["direct-nameserver"], directDnsInput.dns["direct-nameserver"]);
}

const wifiInput = structuredClone(input);
wifiInput.rules.unshift("RULE-SET,wifi-call-hk,HK Calling", "RULE-SET,wifi-call-uk,UK Calling");
wifiInput["rule-providers"]["wifi-call-uk"] = {
  type: "inline", behavior: "classical", payload: ["DOMAIN,epdg.epc.mnc010.mcc234.pub.3gppnetwork.org"]
};
for (const [apply, label, network] of [
  [override, outbound, "feth50"],
  [secondOverride, secondOutbound, "feth52"]
]) {
  const wifi = apply(wifiInput);
  const callingOutbound = `${label} · Wi-Fi Calling`;
  assert(wifi.rules.includes(`RULE-SET,wifi-call-uk,${callingOutbound}`));
  assert(wifi.rules.includes("RULE-SET,wifi-call-hk,HK Calling"));
  assert(!wifi.rules.includes(blockUdp("RULE-SET,wifi-call-uk")));
  assert.deepEqual(wifi["rule-providers"]["wifi-call-uk"], wifiInput["rule-providers"]["wifi-call-uk"]);
  assert.equal(wifi.dns["nameserver-policy"]["rule-set:wifi-call-uk"], `https://1.1.1.1/dns-query#${network}`);
  assert.deepEqual(wifi.proxies.find(({ name }) => name === callingOutbound), {
    name: callingOutbound, type: "direct", "interface-name": network, "ip-version": "ipv4", udp: true
  });
  assert.equal(wifi.proxies.find(({ name }) => name === label).udp, false);
  assert.deepEqual(apply(wifi), wifi);
}
assert.equal(result.listeners, undefined);
for (const [template, label] of [[source, outbound], [secondSource, secondOutbound]]) {
  const settings = {
    listen: "192.0.2.10", network: "192.0.2.0/24", port: 7898,
    username: "fixture", password: "fixture-secret"
  };
  const relayMain = vm.runInNewContext(template.replace(
    "const easyTierRelay = null;", () => `const easyTierRelay = ${JSON.stringify(settings)};`
  ) + "\nmain");
  const relay = relayMain(structuredClone(input));
  assert.equal(relay.rules[0], "SUB-RULE,(IN-NAME,easytier-relay),easytier-relay");
  assert.equal(relay.listeners[0].udp, false);
  const allowed = relay["sub-rules"]["easytier-relay"];
  assert.equal(allowed[0], "NOT,((SRC-IP-CIDR,192.0.2.0/24)),REJECT");
  assert(allowed.includes(`DOMAIN-SUFFIX,claudemcpcontent.com,${label}`));
  assert(allowed.includes(`RULE-SET,${telemetry},${label}`));
  assert(allowed.includes(`IP-ASN,399358,${label},no-resolve`));
  assert(allowed.includes("IP-CIDR6,2607:6bc0::/32,REJECT,no-resolve"));
  assert.equal(allowed.at(-1), "MATCH,REJECT");
  assert(!allowed.some((rule) => rule.startsWith(ntpSelector)));
  assert.equal(JSON.stringify(relayMain(structuredClone(relay))), JSON.stringify(relay));
}
console.log("Both CT UK override checks passed");
