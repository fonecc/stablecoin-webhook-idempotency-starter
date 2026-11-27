CREATE TABLE orders (
  id VARBINARY(64) PRIMARY KEY,
  network VARBINARY(32) NOT NULL,
  asset VARBINARY(64) NOT NULL,
  amount_minor VARBINARY(78) NOT NULL,
  expires_at BIGINT UNSIGNED NOT NULL,
  status ENUM('pending', 'fulfilled') NOT NULL DEFAULT 'pending',
  fulfilled_at TIMESTAMP NULL DEFAULT NULL
) ENGINE=InnoDB;

CREATE TABLE webhook_events (
  id VARBINARY(64) PRIMARY KEY,
  body_hash BINARY(32) NOT NULL,
  received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Example quote: 2.50 USDC (6 decimals) on Base mainnet.
INSERT INTO orders (id, network, asset, amount_minor, expires_at)
VALUES ('demo-order', 'eip155:8453', '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
        '2500000', UNIX_TIMESTAMP() + 3600);
