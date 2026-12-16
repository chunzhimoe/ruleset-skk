# AI 流量经 UFI 覆写：新增 GPT 与 Antigravity，更新流量不走 UFI

## 背景
Clash Party 中两份 UFI 覆写（`claude-google-ufi1.js` / `claude-google-ufi2.js`）原先只把 Claude 与谷歌搜索送往 UFI（计流量的 4G）。用户要求「gpt antigravity 也走那个，但是更新别走」：GPT（ChatGPT 桌面端 / Codex CLI）与 Antigravity（桌面端 / agy CLI）也走 UFI，但各应用的更新下载不得消耗 UFI 流量。

## 文件
- `config/clash-party-ai-ufi1.js`：镜像 Clash Party `override/1a275037920.js`（出站 `CT-UK · UFI 1`，网卡 `feth50`）
- `config/clash-party-ai-ufi2.js`：镜像 `override/1a275037921.js`（出站 `CT-UK · UFI 2`，网卡 `feth52`）
- 两份文件仅前三行（注释、出站名、网卡）不同。核心符号：`aiProcesses`、`updateHosts`、`updateRegexes`、`updaterProcess`、`sharedUpdateSelectors`、`updateTarget`、`routedHosts`、`routedDomains`。

## 行为变化
- 新增进程：`(ChatGPT|Codex).app/Contents/`（`/Applications/Codex.app的替身` 指向的 Codex.app 已不存在，现为 Bundle ID `com.openai.codex` 的 ChatGPT.app，含内置 codex-cli）、`Caskroom/codex/`（Codex CLI）、`Antigravity.app/Contents/`（含 Helper 与 `Resources/bin/language_server`）、`antigravity-cli/`（agy）。
- 新增域名：OpenAI `openai.com`、`chatgpt.com`、`chat.com`、`oaistatic.com`、`oaiusercontent.com`、`sora.com`、`openaiapi-site.azureedge.net`、`openaicom.imgix.net` 后缀及 `chat.openai.com.cdn.cloudflare.net`、`openai-api.arkoselabs.com`、`chatgpt.livekit.cloud`；Antigravity `antigravity.google` 后缀及 `antigravity-unleash.goog`、`(daily-)cloudcode-pa(.sandbox).googleapis.com`、`businessaicode(.us.rep/.eu.rep/.mtls).googleapis.com`。未引入 IP-ASN 20473、stripe.com、auth0.com、algolia.net 等宽泛第三方条目。
- 更新排除（全部置于进程规则之前，出口为「🚀 节点选择」，无则 MATCH 目标，再无则 DIRECT）：
  - 全局：`downloads.claude.ai`、`persistent.oaistatic.com`、`updates.oaistatic.com`、`releases.openai.com`、`oaisidekickupdates.blob.core.windows.net`、`antigravity-{hub,ide,cli}-auto-updater-974169037036.us-central1.run.app` 及兜底 `DOMAIN-REGEX ^antigravity-…auto-updater….run.app$`；以及上述 App 内 `Sparkle/Squirrel.framework` 更新器进程。
  - 仅限 AI 进程：`storage.googleapis.com`、`*.gvt1.com`、`dl.google.com`、`update.googleapis.com`、`api.github.com`、`github.com`、`codeload.github.com`、`*.githubusercontent.com`、`registry.npmjs.org`、`formulae.brew.sh`。
- DNS：AI 域名的 nameserver-policy 绑定 UFI DoH；落在通配内的更新主机单独指向订阅默认 `nameserver`，并排在通配之前。
- 保留：回环 DIRECT → UDP REJECT → UFI 顺序、纯 IPv4 且 `udp:false` 的直连出站、`direct-nameserver-follow-policy`、幂等重跑。

## 测试
- `node --check` 两份脚本：通过。
- `scratch/test_ai_ufi_overrides.js`（node:vm 载入并以示例订阅运行 `main()`）：幂等、更新排除在进程规则之前、每个进程「回环 DIRECT → UDP REJECT → UFI」、所有 UFI 规则前有 UDP REJECT、DNS 策略与 MATCH/DIRECT 回退均通过（两份各 134 条规则）。
- `mihomo -d work -f <输出> -t`：两份均 `test is successful`。
- 未在 Clash Party 中启用、热重载或真实抓包验证。

## 风险与后续
- Claude Code / Codex / agy 均由 Homebrew 安装，主要由 `brew upgrade` 更新（brew/curl 进程不受进程规则影响）；Codex 只做版本检查。
- 更新端点通过二进制/asar 字符串与实时 appcast/API 确认，未来可能变化；`claude.ai/api/desktop/.../redirect` 仅为路径级跳转，无法按域名区分。
- ChatGPT 语音（WebRTC UDP）在 UFI 上会因 UDP REJECT 不可用。
- `persistent.oaistatic.com` 与共享主机排除后走代理，不再经 UFI。
