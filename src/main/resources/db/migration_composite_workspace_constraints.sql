-- Non-destructive migration for Quantix workspace-scoped uniqueness
-- Preserves all existing rows in quantix_db without dropping tables or deleting data.

-- Pre-check (must return 0 rows before adding composite constraints):
-- SELECT user_id, code, COUNT(*) c FROM warehouses GROUP BY user_id, code HAVING c > 1;
-- SELECT user_id, reference_no, COUNT(*) c FROM stock_movements GROUP BY user_id, reference_no HAVING c > 1;

-- 1. Warehouses: replace global unique(code) with composite unique(user_id, code)
ALTER TABLE warehouses
    DROP INDEX UK6herdbg4x5wp6gkor8epv73oc,
    ADD CONSTRAINT uk_warehouses_user_code UNIQUE (user_id, code);

-- 2. Stock Movements: replace global unique(reference_no) with composite unique(user_id, reference_no)
ALTER TABLE stock_movements
    DROP INDEX UK6y8b5sdbrrvn26ggvkjlxrq6x,
    ADD CONSTRAINT uk_stock_movements_user_ref UNIQUE (user_id, reference_no);

-- Rollback SQL (only if zero cross-workspace duplicates exist):
-- ALTER TABLE warehouses DROP INDEX uk_warehouses_user_code, ADD UNIQUE INDEX UK6herdbg4x5wp6gkor8epv73oc (code);
-- ALTER TABLE stock_movements DROP INDEX uk_stock_movements_user_ref, ADD UNIQUE INDEX UK6y8b5sdbrrvn26ggvkjlxrq6x (reference_no);

