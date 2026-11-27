# 稳定币支付 Webhook 与幂等履约（EVM / USDC）

[English](README.md)

浏览器只提交商品标识；商户后端锁定订单的网络、代币合约、金额和报价过期时间。链上索引器在确认交易最终性后发送签名通知；商户验签、对账并记录履约结果。生产系统还需要投递日志、安全重放和部分或全额退款流程。

## 示例

- `server.js`：接收 `POST /webhook`，先对原始字节验签，再解析 JSON。
- `webhook.js`：校验报价并在同一个 MySQL 事务中写入事件和推进订单。`SELECT … FOR UPDATE` 串行化同一订单的并发处理；事件 ID 主键拦截重投；订单只从 `pending` 变为 `fulfilled`。
- `schema.sql`：建表并预置一笔有效期为一小时的 Base USDC 订单。金额使用最小单位的十进制字符串，`2500000` 即 2.50 USDC。

## 本地运行

需要 Node.js 20+、MySQL 8 和 `curl`。先创建空数据库 `webhook_demo`，将 `schema.sql` 导入其中，再运行：

```sh
npm install
export DATABASE_URL='mysql://user:password@127.0.0.1:3306/webhook_demo'
export WEBHOOK_SECRET='local-demo-only'
npm start
```

另开终端发送已签名的模拟通知：

```sh
export WEBHOOK_SECRET='local-demo-only'
export BODY='{"type":"payment.confirmed","eventId":"evt-1","orderId":"demo-order","network":"eip155:8453","asset":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","amountMinor":"2500000","paidAt":'"$(date +%s)"'}'
send() {
  TS=$(date +%s)
  SIG=$(node -e 'const {createHmac}=require("node:crypto"); process.stdout.write(createHmac("sha256",process.env.WEBHOOK_SECRET).update(process.argv[1]+"."+process.env.BODY).digest("hex"))' "$TS")
  curl -sS http://127.0.0.1:3000/webhook \
    -H "X-Webhook-Timestamp: $TS" -H "X-Webhook-Signature: $SIG" \
    -H 'Content-Type: application/json' --data-binary "$BODY"
  printf '\n'
}
send  # fulfilled
send  # duplicate
BODY=$(printf '%s' "$BODY" | sed 's/evt-1/evt-2/')
send  # already_fulfilled
```

签名格式为 `hex(HMAC-SHA256(secret, timestamp + "." + rawBody))`，时间戳为 Unix 秒，允许前后 300 秒偏差。重试应保留原事件 ID 和原请求体字节，重新生成签名时间戳；同一 ID 对应不同请求体时返回 `409`。订单过期以通知中的已签名付款时间 `paidAt` 判断，而不是通知到达时间。验签失败返回 `401`，无效事件返回 `400`，数据库处理失败返回 `503`，可重试。

本例将订单状态和履约时间作为本地凭证，不发送邮件、不发放许可证，也不直接验证链上交易。实际接入时，上游必须核实链上最终性、收款地址并将转账唯一绑定到订单；对外部履约应使用事务性 Outbox，且由下游按订单 ID 幂等处理。生产环境请使用 HTTPS 和独立随机密钥。

完整白标架构与定制集成：[StableIn Payments](https://fone.cc/zh/products/stablein-payments/) · [Web3 开发服务](https://fone.cc/services/web3-development/)
