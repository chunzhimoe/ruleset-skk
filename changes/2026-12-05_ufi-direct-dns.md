# 修复 UFI 覆写的 ChatGPT 和 Grok DNS 分流

现用订阅配置了 `direct-nameserver`。两份 UFI 覆写将 AI 规则交给 Mihomo 的直连出口，并在 `nameserver-policy` 中指定绑定 USB 网卡的 Cloudflare DoH。Mihomo 默认让直连解析跳过该策略。在独立实例中复现时，直连解析返回了错误的 ChatGPT 和 Grok 地址，两台 UFI 均拨号超时。

`config/clash-party-ct-uk.js` 的 `main` 在 DNS 已启用且配置了直连 DNS 时，显式启用 `direct-nameserver-follow-policy`。`config/clash-party-ufi2.js` 由生成脚本同步。配置了域名策略的直连请求现在遵循策略，其余直连请求仍可使用订阅指定的 DNS。这个 Mihomo 开关也适用于订阅原有的直连域名策略。

## 验证

- 两份脚本均通过 `node --check`，另运行了 `node scripts/build_clash_ufi2.js --check`、`node test/check_ct_uk_override.js`、`python3 -B -m unittest discover -s test` 和 `git diff --check`，全部通过。
- 用现用订阅的 DNS 设置和实际规则列表构造独立 Mihomo 实例。两份修复后的配置均通过 `mihomo -t`。运行时日志确认 ChatGPT 和 Grok 使用各自 UFI 的 DoH 和直连出口，四次访问均返回 HTTP 200。
- 已更新 Clash Party 中保存的两份覆写脚本，保留各自的 EasyTier 设置。写入前后核对了覆写登记、订阅登记和生效配置，两份 UFI 覆写继续处于关闭状态。
- Codex compact 在 UFI 覆写关闭期间仍记录过 TLS 提前断开，尚未验证登录后的 compact 请求能完整结束。

改动归档在 `codex/sync-skk-ai` 分支。提交及推送状态以 Git 记录为准。
