ALTER TABLE transactions ADD COLUMN IF NOT EXISTS gross_amount NUMERIC(14, 2);
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS commission_amount NUMERIC(14, 2);
CREATE INDEX IF NOT EXISTS ix_transactions_cost_source ON transactions ((NULLIF(TRIM(product_name), '')), created_at) WHERE status = 'APPROVED';
INSERT INTO dashboard_product_cost_versions (source_name, effective_at, amount)
SELECT TRIM(t.product_name), TIMESTAMP '1900-01-01', MIN(c.amount)
FROM transactions t
JOIN dashboard_product_costs c ON c.product_id = t.product_id
WHERE NULLIF(TRIM(t.product_name), '') IS NOT NULL
GROUP BY TRIM(t.product_name)
HAVING MIN(c.amount) = MAX(c.amount)
ON CONFLICT DO NOTHING;
