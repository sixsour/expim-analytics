-- Keep the two one-to-many joins independent, even for a split FIFO sale.
WITH period_sales AS (
 SELECT * FROM transactions WHERE at BETWEEN $start AND $end
), costs AS (
 SELECT sale_id,SUM(qty*price) cost FROM fifo_allocations
 WHERE sale_id IN (SELECT id FROM period_sales) GROUP BY sale_id
), fees AS (
 SELECT sale_id,SUM(amount) expenses,
 SUM(CASE WHEN kind='commission' THEN amount ELSE 0 END) commission,
 SUM(CASE WHEN kind='shipping' THEN amount ELSE 0 END) shipping,
 SUM(CASE WHEN kind='ads' THEN amount ELSE 0 END) ads
 FROM financial_operations
 WHERE sale_id IN (SELECT id FROM period_sales) GROUP BY sale_id
), details AS (
 SELECT t.*, t.price*t.qty revenue,c.cost,coalesce(f.expenses,0) expenses,
 coalesce(f.commission,0) commission,coalesce(f.shipping,0) shipping,coalesce(f.ads,0) ads
 FROM period_sales t JOIN costs c ON t.id=c.sale_id LEFT JOIN fees f ON t.id=f.sale_id
), metrics AS (
 SELECT *,revenue-cost-expenses profit FROM details
), dimensions AS (
 SELECT 'sku' dimension,sku label,* FROM metrics
 UNION ALL SELECT 'market',market,* FROM metrics
 UNION ALL SELECT 'day',substr(at,1,10),* FROM metrics
 UNION ALL SELECT 'total','Итого',* FROM metrics
)
SELECT 'sale' dimension,sku label,id,at,price,market,qty,revenue,cost,expenses,profit,commission,shipping,ads FROM metrics
UNION ALL
SELECT dimension,label,NULL,NULL,NULL,NULL,SUM(qty),SUM(revenue),SUM(cost),SUM(expenses),SUM(profit),
 SUM(commission),SUM(shipping),SUM(ads) FROM dimensions GROUP BY dimension,label;
