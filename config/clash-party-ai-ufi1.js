// Clash Party 覆写（UFI 1 / feth50）：分流 Claude + GPT（ChatGPT/Codex）+ Antigravity（含桌面端/CLI 进程、域名、遥测、Anthropic IP/ASN）+ 谷歌搜索；各应用的更新流量一律不走 UFI。
const outbound = "CT-UK · UFI 1";
const usbInterface = "feth50";
// 如需为 EasyTier 内网提供中继入口，填入 { listen, network, port, username, password }；不需要则保持 null。
const easyTierRelay = null;

function main(config) {
  if (!Array.isArray(config.rules)) return config;

  // 0. 更新流量出口：优先订阅的「🚀 节点选择」，其次 MATCH 目标，最后 DIRECT；绝不使用 UFI
  const groupNames = new Set((config["proxy-groups"] || []).map((group) => group && group.name));
  const matchTarget = config.rules
    .find((rule) => typeof rule === "string" && /^MATCH,/.test(rule))
    ?.split(",")[1]
    ?.trim();
  const updateTarget = groupNames.has("🚀 节点选择")
    ? "🚀 节点选择"
    : matchTarget && matchTarget !== outbound && matchTarget !== "REJECT" && matchTarget !== "REJECT-DROP"
      ? matchTarget
      : "DIRECT";

  // 1. 进程：Claude 桌面端 / Claude Code、ChatGPT(Codex) 桌面端 / Codex CLI、Antigravity 桌面端 / agy CLI
  //    （/Applications/Codex.app 替身指向的 Codex.app 已更名为 ChatGPT.app，Bundle ID 仍为 com.openai.codex）
  const aiProcesses = [
    String.raw`PROCESS-NAME-REGEX,(?i)^(Claude( Helper( \x28(GPU|Plugin|Renderer)\x29)?)?|claude-ios-sim)$`,
    "PROCESS-PATH-REGEX,(?i)(^|/)Claude[.]app/Contents/",
    "PROCESS-PATH-REGEX,(?i)(^|/)claude-code/",
    "PROCESS-PATH-REGEX,(?i)(^|/)(ChatGPT|Codex)[.]app/Contents/",
    "PROCESS-PATH-REGEX,(?i)(^|/)Caskroom/codex/",
    "PROCESS-PATH-REGEX,(?i)(^|/)Antigravity[.]app/Contents/",
    "PROCESS-PATH-REGEX,(?i)(^|/)antigravity-cli/"
  ];

  // 2. 更新专用主机（全局排除，位于所有 UFI 规则之前；其中部分落在 claude.ai / openai.com / oaistatic.com 后缀内）
  const updateHosts = [
    "downloads.claude.ai", // Claude Code 原生安装/自更新
    "persistent.oaistatic.com", // ChatGPT(Codex) 桌面端 Sparkle appcast 与安装包
    "updates.oaistatic.com", // ChatGPT(Codex) 桌面端备用 appcast
    "releases.openai.com", // Codex 发布包
    "oaisidekickupdates.blob.core.windows.net", // ChatGPT(Codex) 桌面端组件更新
    "antigravity-hub-auto-updater-974169037036.us-central1.run.app", // Antigravity 桌面端 electron-updater
    "antigravity-ide-auto-updater-974169037036.us-central1.run.app", // Antigravity IDE 更新 API
    "antigravity-cli-auto-updater-974169037036.us-central1.run.app" // agy CLI 自更新
  ];
  const updateRegexes = [String.raw`^antigravity-[a-z0-9-]*auto-updater[a-z0-9-]*\.[a-z0-9.-]+\.run\.app$`];
  // 更新器自身进程（Sparkle / Squirrel ShipIt）
  const updaterProcess = String.raw`PROCESS-PATH-REGEX,(?i)(^|/)(ChatGPT|Codex|Claude|Antigravity)[.]app/Contents/Frameworks/(Sparkle|Squirrel)[.]framework/`;
  // 共享下载 / 版本检查主机：仅当来自上述 AI 进程时排除（不改变其他应用对这些域名的分流）
  const sharedUpdateSelectors = [
    "DOMAIN,storage.googleapis.com", // claude-code-dist / antigravity-public 制品桶
    "DOMAIN-SUFFIX,gvt1.com", // edgedl.me.gvt1.com：Antigravity 安装包、Chromium 组件
    "DOMAIN,dl.google.com",
    "DOMAIN,update.googleapis.com", // Chromium 组件更新
    "DOMAIN,api.github.com", // Codex CLI 版本检查 releases/latest
    "DOMAIN,github.com",
    "DOMAIN,codeload.github.com",
    "DOMAIN-SUFFIX,githubusercontent.com",
    "DOMAIN,registry.npmjs.org", // npm 渠道更新检查
    "DOMAIN,formulae.brew.sh" // Homebrew cask 版本检查
  ];

  const updateSelectors = [
    ...updateHosts.map((host) => `DOMAIN,${host}`),
    ...updateRegexes.map((regex) => `DOMAIN-REGEX,${regex}`),
    updaterProcess
  ];
  const updateRules = [
    ...updateSelectors.map((selector) => `${selector},${updateTarget}`),
    ...aiProcesses.map(
      (process) => `AND,((${process}),(OR,(${sharedUpdateSelectors.map((s) => `(${s})`).join(",")}))),${updateTarget}`
    )
  ];

  // 3. 精确主机：谷歌搜索主域名、claude.site、Antigravity 后端（避免把 YouTube/Gmail/Drive/Gemini 等拖进 UFI）
  const routedHosts = [
    "google.com",
    "www.google.com",
    "claude.site",
    "antigravity-unleash.goog",
    "cloudcode-pa.googleapis.com",
    "daily-cloudcode-pa.googleapis.com",
    "daily-cloudcode-pa.sandbox.googleapis.com",
    "businessaicode.googleapis.com",
    "businessaicode.us.rep.googleapis.com",
    "businessaicode.eu.rep.googleapis.com",
    "businessaicode.mtls.googleapis.com",
    "chat.openai.com.cdn.cloudflare.net",
    "openai-api.arkoselabs.com",
    "chatgpt.livekit.cloud"
  ];

  // 4. 后缀域名：Claude / Anthropic（认证、CDN、遥测、风控/KYC）+ OpenAI / ChatGPT + Antigravity
  const routedDomains = [
    "claude.ai",
    "claude.com",
    "claudeusercontent.com",
    "anthropic.com",
    "clau.de",
    "claudemcpclient.com",
    "claudemcpcontent.com",
    "anthropic.com.cdn.cloudflare.net",
    "servd-anthropic-website.b-cdn.net",
    "anthropic.auth0.com",
    "anthropic-com.ghost.io",
    "sentry.io",
    "statsigapi.net",
    "browser-intake-us5-datadoghq.com",
    "intercom.io",
    "intercomcdn.com",
    "cdn.usefathom.com",
    "withpersona.com",
    "frompersona.com",
    "openai.com",
    "chatgpt.com",
    "chat.com",
    "oaistatic.com",
    "oaiusercontent.com",
    "sora.com",
    "openaiapi-site.azureedge.net",
    "openaicom.imgix.net",
    "antigravity.google"
  ];

  const claudeTelemetry = "claude-code-telemetry";
  const providers = (config["rule-providers"] ||= {});
  providers[claudeTelemetry] = {
    type: "inline",
    behavior: "classical",
    payload: [
      "DOMAIN-KEYWORD,datadog",
      "DOMAIN-KEYWORD,sentry",
      "DOMAIN-KEYWORD,sift"
    ]
  };

  const exactDomainRules = routedHosts.map((host) => `DOMAIN,${host},`);
  const suffixRules = routedDomains.map((domain) => `DOMAIN-SUFFIX,${domain},`);

  const scopedDomainRules = [
    ...exactDomainRules.map((rule) => rule + outbound),
    ...suffixRules.map((rule) => rule + outbound),
    `RULE-SET,${claudeTelemetry},${outbound}`
  ];

  // Anthropic IPv4 / ASN 兜底；UFI 仅提供 IPv4，拒绝 Anthropic IPv6 防止泄露到 Mac 默认网卡
  const claudeIpRules = [
    `IP-CIDR,160.79.104.0/21,${outbound},no-resolve`,
    "IP-CIDR6,2607:6bc0::/32,REJECT,no-resolve",
    `IP-ASN,399358,${outbound},no-resolve`
  ];

  // 顺序：更新排除 → （每个进程）回环直连 → 进程 UFI → 域名 → IP
  // 进程规则前保留回环直连，避免影响本地 MCP / OAuth 回调 / 语言服务器
  const leadingRules = [
    ...updateRules,
    ...aiProcesses.flatMap((process) => [
      `AND,((${process}),(OR,((IP-CIDR,127.0.0.0/8,no-resolve),(IP-CIDR6,::1/128,no-resolve)))),DIRECT`,
      `${process},${outbound}`
    ]),
    ...scopedDomainRules,
    ...claudeIpRules
  ];

  // 幂等去重：清理已生成规则（含出口不同的旧更新排除），保留订阅里其余所有规则
  const generatedRules = new Set(leadingRules);
  const generatedPrefixes = [
    ...exactDomainRules,
    ...updateRules.map((rule) => rule.slice(0, rule.lastIndexOf(",") + 1))
  ];
  const existingRules = config.rules.filter(
    (rule) =>
      typeof rule !== "string" ||
      (!generatedRules.has(rule) && !generatedPrefixes.some((prefix) => rule.startsWith(prefix)))
  );

  // 为所有指向 UFI 的规则生成前置 UDP REJECT（防止 QUIC/HTTP3 经由默认网卡泄露）
  const outgoingRules = [...leadingRules, ...existingRules];
  const udpBlocks = new Map();
  for (const rule of outgoingRules) {
    if (typeof rule !== "string") continue;
    const [type, value, target, ...flags] = rule.split(",");
    if (
      target !== outbound ||
      !/^(DOMAIN|DOMAIN-SUFFIX|PROCESS-(NAME|PATH)(-REGEX)?|RULE-SET|IP-CIDR|IP-ASN)$/.test(type)
    ) {
      continue;
    }
    const selector = [type, value, ...flags].join(",");
    udpBlocks.set(rule, `AND,((NETWORK,UDP),(${selector})),REJECT`);
  }

  const generatedBlocks = new Set(udpBlocks.values());
  config.rules = outgoingRules
    .filter((rule) => !generatedBlocks.has(rule))
    .flatMap((rule) => (udpBlocks.has(rule) ? [udpBlocks.get(rule), rule] : [rule]));

  // 注册 UFI 直连出站（纯 IPv4，关闭 UDP）
  config.proxies = [
    ...(config.proxies || []).filter((proxy) => proxy && proxy.name !== outbound),
    {
      name: outbound,
      type: "direct",
      "interface-name": usbInterface,
      "ip-version": "ipv4",
      udp: false
    }
  ];

  // DNS 策略：仅把 AI + 谷歌搜索 的解析绑定到 UFI 网卡上的 DoH，并确保直连遵循 policy；
  // 落在这些后缀内的更新主机改用订阅默认 nameserver，且排在通配之前
  if (config.dns?.enable) {
    const dnsOverHttps = `https://1.1.1.1/dns-query#${usbInterface}`;
    const defaultNameservers = (config.dns.nameserver || []).filter(
      (server) => typeof server === "string" && !server.includes(`#${usbInterface}`)
    );
    const policy = {};
    if (defaultNameservers.length) {
      for (const host of updateHosts) policy[host] = [...defaultNameservers];
    }
    for (const [key, value] of Object.entries(config.dns["nameserver-policy"] || {})) {
      if (!(key in policy)) policy[key] = value;
    }
    if (!defaultNameservers.length) {
      for (const host of updateHosts) {
        if (typeof policy[host] === "string" && policy[host].includes(`#${usbInterface}`)) delete policy[host];
      }
    }
    for (const host of routedHosts) policy[host] = dnsOverHttps;
    for (const domain of routedDomains) policy[`+.${domain}`] = dnsOverHttps;
    policy[`rule-set:${claudeTelemetry}`] = dnsOverHttps;
    config.dns["nameserver-policy"] = policy;

    if (config.dns["direct-nameserver"]?.length) {
      config.dns["direct-nameserver-follow-policy"] = true;
    }
  }

  // 可选：EasyTier 中继入口（只放行上述 AI + 谷歌搜索 规则，更新主机直接拒绝）
  if (easyTierRelay) {
    const { listen, network, port, username, password } = easyTierRelay;
    if (
      !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(listen) ||
      listen === "0.0.0.0" ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535 ||
      !network ||
      !username ||
      !password
    ) {
      throw new Error("EasyTier relay requires an explicit IPv4 address, port, source CIDR and credentials");
    }
    const name = "easytier-relay";
    const relayRule = `SUB-RULE,(IN-NAME,${name}),${name}`;
    config.listeners = [
      ...(config.listeners || []).filter((listener) => listener && listener.name !== name),
      { name, type: "mixed", listen, port, udp: false, users: [{ username, password }] }
    ];
    (config["sub-rules"] ||= {})[name] = [
      `NOT,((SRC-IP-CIDR,${network})),REJECT`,
      ...updateSelectors.map((selector) => `${selector},REJECT`),
      ...scopedDomainRules,
      ...claudeIpRules,
      "MATCH,REJECT"
    ];
    config.rules = [relayRule, ...config.rules.filter((rule) => rule !== relayRule)];
  }

  return config;
}
