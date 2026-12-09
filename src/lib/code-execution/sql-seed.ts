/**
 * Sample "shop" dataset used by every SQL playground and exercise.
 * The database is reset to exactly this state before each run, so exercises
 * are deterministic and learners can freely INSERT/UPDATE/DELETE/DROP.
 *
 * Tables:
 *   categories(id, name, parent_id)
 *   customers(id, name, email, city, country, tier, signup_date)
 *   products(id, name, category_id, price, stock, active)
 *   orders(id, customer_id, status, ordered_at)
 *   order_items(order_id, product_id, quantity, unit_price)
 *   employees(id, name, title, department, manager_id, salary, hired_on)
 *   reviews(id, product_id, customer_id, rating, body, created_at)
 */
export const SQL_SEED = `
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
SET search_path TO public;

CREATE TABLE categories (
  id        integer PRIMARY KEY,
  name      text NOT NULL UNIQUE,
  parent_id integer REFERENCES categories(id)
);

CREATE TABLE customers (
  id          integer PRIMARY KEY,
  name        text NOT NULL,
  email       text NOT NULL UNIQUE,
  city        text NOT NULL,
  country     text NOT NULL,
  tier        text NOT NULL DEFAULT 'standard' CHECK (tier IN ('standard', 'gold', 'platinum')),
  signup_date date NOT NULL
);

CREATE TABLE products (
  id          integer PRIMARY KEY,
  name        text NOT NULL,
  category_id integer NOT NULL REFERENCES categories(id),
  price       numeric(10,2) NOT NULL CHECK (price >= 0),
  stock       integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  active      boolean NOT NULL DEFAULT true
);

CREATE TABLE orders (
  id          integer PRIMARY KEY,
  customer_id integer NOT NULL REFERENCES customers(id),
  status      text NOT NULL CHECK (status IN ('pending', 'paid', 'shipped', 'delivered', 'cancelled')),
  ordered_at  date NOT NULL
);

CREATE TABLE order_items (
  order_id   integer NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id integer NOT NULL REFERENCES products(id),
  quantity   integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(10,2) NOT NULL,
  PRIMARY KEY (order_id, product_id)
);

CREATE TABLE employees (
  id         integer PRIMARY KEY,
  name       text NOT NULL,
  title      text NOT NULL,
  department text NOT NULL,
  manager_id integer REFERENCES employees(id),
  salary     integer NOT NULL,
  hired_on   date NOT NULL
);

CREATE TABLE reviews (
  id          integer PRIMARY KEY,
  product_id  integer NOT NULL REFERENCES products(id),
  customer_id integer NOT NULL REFERENCES customers(id),
  rating      integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body        text,
  created_at  date NOT NULL
);

INSERT INTO categories (id, name, parent_id) VALUES
  (1, 'Electronics', NULL),
  (2, 'Computers', 1),
  (3, 'Audio', 1),
  (4, 'Home', NULL),
  (5, 'Kitchen', 4),
  (6, 'Books', NULL);

INSERT INTO customers (id, name, email, city, country, tier, signup_date) VALUES
  (1,  'Ava Patel',      'ava@example.com',     'London',    'UK',      'gold',     '2023-01-15'),
  (2,  'Ben Carter',     'ben@example.com',     'Manchester','UK',      'standard', '2023-03-02'),
  (3,  'Chloe Martin',   'chloe@example.com',   'Paris',     'France',  'platinum', '2022-11-20'),
  (4,  'Daniel Kim',     'daniel@example.com',  'Seoul',     'Korea',   'standard', '2024-02-10'),
  (5,  'Elena Rossi',    'elena@example.com',   'Milan',     'Italy',   'gold',     '2023-07-08'),
  (6,  'Farah Khan',     'farah@example.com',   'Mumbai',    'India',   'standard', '2024-05-21'),
  (7,  'George Brown',   'george@example.com',  'New York',  'USA',     'platinum', '2022-09-30'),
  (8,  'Hana Suzuki',    'hana@example.com',    'Tokyo',     'Japan',   'standard', '2023-12-01'),
  (9,  'Ivan Petrov',    'ivan@example.com',    'Berlin',    'Germany', 'gold',     '2024-01-05'),
  (10, 'Julia Santos',   'julia@example.com',   'Lisbon',    'Portugal','standard', '2024-06-14'),
  (11, 'Kofi Mensah',    'kofi@example.com',    'Accra',     'Ghana',   'standard', '2024-08-03'),
  (12, 'Lena Fischer',   'lena@example.com',    'Berlin',    'Germany', 'standard', '2024-09-19');

INSERT INTO products (id, name, category_id, price, stock, active) VALUES
  (1,  'Laptop Pro 14',        2, 1899.00, 12, true),
  (2,  'Laptop Air 13',        2, 1199.00, 25, true),
  (3,  'Mechanical Keyboard',  2,  129.00, 60, true),
  (4,  'Wireless Mouse',       2,   39.50, 150, true),
  (5,  'Noise-Cancelling Headphones', 3, 349.00, 30, true),
  (6,  'Bluetooth Speaker',    3,   89.99, 45, true),
  (7,  'Studio Monitor',       3,  499.00, 0, true),
  (8,  'Espresso Machine',     5,  649.00, 8, true),
  (9,  'Chef Knife',           5,   79.00, 40, true),
  (10, 'Cast Iron Pan',        5,   45.00, 70, true),
  (11, 'Desk Lamp',            4,   34.99, 90, true),
  (12, 'Clean Code',           6,   37.99, 100, true),
  (13, 'Designing Data-Intensive Applications', 6, 49.99, 80, true),
  (14, 'The Pragmatic Programmer', 6, 42.00, 55, true),
  (15, 'Retro Radio',          3,   59.00, 5, false);

INSERT INTO orders (id, customer_id, status, ordered_at) VALUES
  (1,  1, 'delivered', '2024-01-10'),
  (2,  2, 'delivered', '2024-01-22'),
  (3,  3, 'delivered', '2024-02-03'),
  (4,  1, 'delivered', '2024-02-18'),
  (5,  5, 'shipped',   '2024-03-05'),
  (6,  7, 'delivered', '2024-03-11'),
  (7,  4, 'cancelled', '2024-03-15'),
  (8,  3, 'delivered', '2024-04-02'),
  (9,  9, 'paid',      '2024-04-20'),
  (10, 7, 'delivered', '2024-05-06'),
  (11, 6, 'shipped',   '2024-05-25'),
  (12, 8, 'delivered', '2024-06-09'),
  (13, 1, 'paid',      '2024-06-30'),
  (14, 10,'pending',   '2024-07-04'),
  (15, 5, 'delivered', '2024-07-19'),
  (16, 3, 'shipped',   '2024-08-01'),
  (17, 9, 'delivered', '2024-08-15'),
  (18, 7, 'paid',      '2024-09-02'),
  (19, 2, 'cancelled', '2024-09-10'),
  (20, 12,'pending',   '2024-09-28');

INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
  (1, 1, 1, 1899.00), (1, 4, 1, 39.50),
  (2, 12, 2, 37.99),  (2, 14, 1, 42.00),
  (3, 5, 1, 349.00),  (3, 6, 2, 89.99),
  (4, 3, 1, 129.00),  (4, 11, 2, 34.99),
  (5, 8, 1, 649.00),  (5, 9, 1, 79.00),  (5, 10, 1, 45.00),
  (6, 2, 1, 1199.00), (6, 13, 1, 49.99),
  (7, 7, 1, 499.00),
  (8, 13, 1, 49.99),  (8, 12, 1, 37.99),
  (9, 1, 1, 1849.00), (9, 3, 1, 129.00),
  (10, 5, 2, 349.00),
  (11, 10, 2, 45.00), (11, 9, 1, 79.00),
  (12, 6, 1, 89.99),  (12, 11, 1, 34.99),
  (13, 4, 3, 39.50),
  (14, 14, 1, 42.00),
  (15, 2, 1, 1149.00),
  (16, 4, 2, 39.50),  (16, 3, 1, 129.00),
  (17, 8, 1, 649.00),
  (18, 13, 2, 49.99), (18, 14, 1, 42.00), (18, 12, 1, 37.99),
  (19, 6, 1, 89.99),
  (20, 11, 1, 34.99);

INSERT INTO employees (id, name, title, department, manager_id, salary, hired_on) VALUES
  (1,  'Maya Lindqvist', 'CEO',                  'Executive',   NULL, 250000, '2018-04-01'),
  (2,  'Omar Haddad',    'CTO',                  'Engineering', 1,    210000, '2018-09-15'),
  (3,  'Priya Nair',     'Engineering Manager',  'Engineering', 2,    165000, '2019-06-01'),
  (4,  'Lucas Weber',    'Senior Engineer',      'Engineering', 3,    145000, '2020-02-17'),
  (5,  'Sofia Alvarez',  'Engineer',             'Engineering', 3,    118000, '2021-08-23'),
  (6,  'Tom Becker',     'Engineer',             'Engineering', 3,    112000, '2022-11-07'),
  (7,  'Grace Liu',      'VP Sales',             'Sales',       1,    180000, '2019-01-14'),
  (8,  'Noah Wilson',    'Account Executive',    'Sales',       7,     95000, '2021-05-03'),
  (9,  'Isla Murphy',    'Account Executive',    'Sales',       7,     91000, '2023-03-20'),
  (10, 'Raj Malhotra',   'Support Lead',         'Support',     1,     88000, '2020-10-12');

INSERT INTO reviews (id, product_id, customer_id, rating, body, created_at) VALUES
  (1,  1, 1, 5, 'Fast and quiet.',                 '2024-01-20'),
  (2,  4, 1, 4, 'Good battery life.',              '2024-01-21'),
  (3,  12, 2, 5, 'Changed how I write code.',      '2024-02-01'),
  (4,  5, 3, 4, 'Great noise cancelling.',         '2024-02-15'),
  (5,  6, 3, 3, 'Decent for the price.',           '2024-02-16'),
  (6,  2, 7, 5, 'Perfect travel laptop.',          '2024-03-20'),
  (7,  13, 7, 5, 'Essential reading.',             '2024-03-22'),
  (8,  13, 3, 4, 'Dense but worth it.',            '2024-04-10'),
  (9,  5, 7, 2, 'Uncomfortable after an hour.',    '2024-05-15'),
  (10, 8, 5, 5, 'Café-quality espresso.',          '2024-07-25'),
  (11, 6, 8, 4, NULL,                              '2024-06-20'),
  (12, 2, 5, 3, 'Fine, but the screen is small.',  '2024-07-28');
`;

export const SQL_SCHEMA_SUMMARY = [
  { table: "customers", columns: "id, name, email, city, country, tier, signup_date", rows: 12 },
  { table: "products", columns: "id, name, category_id, price, stock, active", rows: 15 },
  { table: "categories", columns: "id, name, parent_id", rows: 6 },
  { table: "orders", columns: "id, customer_id, status, ordered_at", rows: 20 },
  { table: "order_items", columns: "order_id, product_id, quantity, unit_price", rows: 34 },
  { table: "employees", columns: "id, name, title, department, manager_id, salary, hired_on", rows: 10 },
  { table: "reviews", columns: "id, product_id, customer_id, rating, body, created_at", rows: 12 },
];
