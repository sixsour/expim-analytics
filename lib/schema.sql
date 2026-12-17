CREATE TABLE products(id INTEGER PRIMARY KEY, sku TEXT UNIQUE NOT NULL) STRICT;
CREATE TABLE marketplace_listings(
 id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products,
 market TEXT NOT NULL CHECK(market IN ('Ozon','WB')), external_id TEXT NOT NULL,
 UNIQUE(market,external_id)
) STRICT;
CREATE TABLE receipts(
 id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products,
 at TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty>0), price INTEGER NOT NULL CHECK(price>=0)
) STRICT;
CREATE TABLE sales(
 id INTEGER PRIMARY KEY, listing_id INTEGER NOT NULL REFERENCES marketplace_listings,
 at TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty>0), price INTEGER NOT NULL CHECK(price>=0)
) STRICT;
CREATE TABLE fifo_allocations(
 sale_id INTEGER REFERENCES sales, receipt_id INTEGER REFERENCES receipts,
 qty INTEGER NOT NULL CHECK(qty>0), price INTEGER NOT NULL CHECK(price>=0),
 PRIMARY KEY(sale_id,receipt_id)
) STRICT;
CREATE TABLE financial_operations(
 id INTEGER PRIMARY KEY, sale_id INTEGER REFERENCES sales, at TEXT NOT NULL, market TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('commission','shipping','ads')), amount INTEGER NOT NULL CHECK(amount>=0)
) STRICT;
CREATE INDEX expenses_sale ON financial_operations(sale_id);
CREATE INDEX sales_time ON sales(at);
CREATE INDEX receipts_product ON receipts(product_id,at);
CREATE VIEW transactions AS
 SELECT s.*, l.product_id,l.market,p.sku FROM sales s JOIN marketplace_listings l ON l.id=s.listing_id
 JOIN products p ON p.id=l.product_id;
INSERT INTO products VALUES(1,'Товар А'),(2,'Товар Б');
INSERT INTO marketplace_listings VALUES(1,1,'Ozon','oz-a'),(2,1,'WB','wb-a'),(3,2,'Ozon','oz-b'),(4,2,'WB','wb-b');
INSERT INTO receipts VALUES(1,1,'2026-12-01T10:00',1,80000),(2,1,'2026-12-03T10:00',3,100000),(3,2,'2026-12-04T10:00',5,60000);
INSERT INTO sales VALUES(1,1,'2026-12-05T12:00',2,150000),(2,2,'2026-12-06T12:00',1,150000),(3,3,'2026-12-07T12:00',2,120000);
INSERT INTO financial_operations(sale_id,at,market,kind,amount)
 SELECT id,at,market,'commission',CASE id WHEN 1 THEN 30000 WHEN 2 THEN 15000 ELSE 24000 END FROM transactions
 UNION ALL SELECT id,at,market,'shipping',CASE id WHEN 1 THEN 10000 WHEN 2 THEN 5000 ELSE 12000 END FROM transactions
 UNION ALL SELECT id,at,market,'ads',CASE id WHEN 1 THEN 15000 WHEN 2 THEN 10000 ELSE 8000 END FROM transactions;
