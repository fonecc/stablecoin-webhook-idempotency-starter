# Stablecoin Checkout Webhook & Idempotent Fulfillment Patterns (EVM / USDC)

Reference patterns for connecting on-chain ERC-20 stablecoin payments to real merchant order fulfillment without double-delivering goods or trusting browser-submitted amounts.
[简体中文](README.zh-CN.md)
## Why "Just Watch a Wallet Address" Breaks in Production
Accepting USDC in a demo is easy. Running a real merchant checkout breaks in four predictable places:
1. **Client-side price tampering**: Never trust an amount passed from the browser. The browser should only submit a product identifier; the merchant backend locks the exact asset, network, quote expiry, and amount.
2. **Webhook retries causing duplicate fulfillment**: Payment indexers retry webhooks on timeouts. Without an idempotent state machine keyed by order/event ID, your worker grants the digital license or subscription twice.
3. **Unverified webhook payloads**: Always verify signed webhook payloads and cross-check order status before triggering fulfillment.
4. **No refund or ops replay path**: Support teams need a way to inspect delivery logs, replay a failed notification safely, and issue partial or full refunds back to the buyer.

## Architecture Flow
1. Storefront submits product ID -> Merchant backend creates a locked quote & order.
2. Buyer confirms asset, network, and amount in checkout -> Net amount routes to the merchant wallet with platform fees recorded separately.
3. Indexer confirms on-chain finality -> Sends signed webhook to merchant backend.
4. Merchant worker verifies signature & idempotency key -> Executes single fulfillment and records receipt.
5. Ops & merchant console -> Asset reports, safe webhook replay, and partial/full refunds.

## Full White-Label Source Code & Custom Integration
Need the complete working stack (**Solidity + Foundry + TypeScript + NestJS + MySQL**) with multi-merchant checkout, signed webhooks, idempotent worker delivery, and refund workflows?

- Full product architecture & walkthrough: [StableIn Payments — Fone (0xF1)](https://fone.cc/products/stablein-payments/)
- 中文产品介绍与架构说明：[StableIn Payments 白标稳定币支付网关](https://fone.cc/zh/products/stablein-payments/)
- Custom Web3 payment & smart contract delivery: [Web3 Development Services](https://fone.cc/services/web3-development/)
