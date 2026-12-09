import type { Lesson } from "@/types/content";

const transactionsMigrationsTypeorm: Lesson = {
  slug: "transactions-migrations-typeorm",
  title: "Repositories, Transactions, Migrations and TypeORM",
  level: "advanced",
  minutes: 50,
  summary: "Hide data access behind repositories, keep multi-step writes atomic with Prisma and TypeORM transactions, retry serialization failures, evolve the schema safely with migrations, and know when TypeORM is the better fit.",
  objectives: [
    "Apply the repository pattern in Nest with an injection token and swappable implementations",
    "Use Prisma batch and interactive transactions, isolation levels and timeouts correctly",
    "Retry transactions that fail with serialization or deadlock errors",
    "Run Prisma Migrate and TypeORM migrations safely in development and production",
    "Model relations and transactions with @nestjs/typeorm and compare it with Prisma",
  ],
  keyConcepts: ["Repository pattern", "Injection token", "$transaction", "Interactive transaction", "Isolation level", "Serialization failure (40001 / P2034)", "Prisma Migrate", "migrate deploy", "Expand and contract", "TypeORM DataSource", "QueryRunner", "synchronize: false"],

  what: `This lesson covers the parts of data access that decide whether a backend stays correct as it grows:

- The **repository pattern**: services depend on an interface such as \`OrdersRepository\` (\`findById\`, \`save\`), not on Prisma or TypeORM directly. Nest wires the implementation through an **injection token**.
- **Transactions**: several statements that must succeed or fail together (create an order, insert its items, decrement stock). Prisma offers batch (\`$transaction([...])\`) and interactive (\`$transaction(async (tx) => ...)\`) transactions; TypeORM offers \`dataSource.transaction()\` and the lower-level \`QueryRunner\`.
- **Migrations**: versioned SQL files that move the schema from one version to the next, applied in order and recorded in a history table (\`_prisma_migrations\` or TypeORM's \`migrations\`).
- **TypeORM** with \`@nestjs/typeorm\`: decorator-based entities, \`Repository<T>\` injection and relation decorators, the main alternative to Prisma in Nest projects.`,

  why: `Without these tools, real systems break in predictable ways:

- A service that calls \`prisma.order.create\` and then \`prisma.product.update\` without a transaction can leave an order without reserved stock when the second call fails or the pod is killed between them.
- Two concurrent checkouts can both read "1 left" and both succeed unless the isolation level or a conditional update prevents it.
- Changing the schema by hand, or with TypeORM's \`synchronize: true\`, in production can silently drop a column and its data.
- Services tied directly to an ORM are hard to unit-test and hard to migrate when the ORM changes major version (Prisma 7 changed client generation; TypeORM 0.3 replaced \`getRepository()\` globals with \`DataSource\`).

Repositories, transactions and migrations turn these failure modes into explicit, reviewable code.`,

  how: `1. **Repository**: declare \`export const ORDERS_REPOSITORY = Symbol('ORDERS_REPOSITORY')\` and an \`OrdersRepository\` interface. A module provides \`{ provide: ORDERS_REPOSITORY, useClass: PrismaOrdersRepository }\` and services use \`@Inject(ORDERS_REPOSITORY)\`. Tests provide an in-memory class instead.
2. **Transaction**: Prisma's interactive \`$transaction(fn)\` takes a connection from the pool, sends \`BEGIN\`, passes a transaction-bound client \`tx\` to \`fn\`, and sends \`COMMIT\` when the promise resolves or \`ROLLBACK\` when it rejects or exceeds \`timeout\` (default 5000 ms). Every query that must be atomic has to use \`tx\`, not the outer client.
3. **Concurrency**: under \`Serializable\` (or with \`SELECT ... FOR UPDATE\`), PostgreSQL aborts one of two conflicting transactions with SQLSTATE \`40001\` (Prisma surfaces it as \`P2034\`). The caller retries the whole transaction with backoff.
4. **Migration**: \`prisma migrate dev\` diffs \`schema.prisma\` against the database, writes \`prisma/migrations/<timestamp>_<name>/migration.sql\` and applies it locally. In CI/CD, \`prisma migrate deploy\` applies only pending files in order and records each with a checksum. TypeORM generates a class with \`up()\` / \`down()\` via \`typeorm migration:generate\` and applies it with \`migration:run\`.`,

  subtopics: [
    {
      title: "The repository pattern in Nest",
      body: `A repository is a collection-like interface for one aggregate: \`findById\`, \`findByCustomer\`, \`save\`. Business rules live in services; SQL and ORM details live in the repository implementation.

Use it where it pays off: aggregates with real rules (orders, payments) and code you unit-test heavily. For simple CRUD, injecting \`PrismaService\` directly into a service is fine; wrapping every Prisma call in a pass-through repository just adds files. Keep repository methods **intention-revealing** (\`reserveStock(productId, qty)\`) rather than generic (\`update(where, data)\`), so the database invariants stay inside one class.

Because TypeScript interfaces disappear at runtime, Nest cannot inject by interface. Use a \`Symbol\` or string token with \`@Inject()\`, or an **abstract class**, which exists at runtime and can be used as the token directly.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.repository.ts",
        code: `export abstract class OrdersRepository {
  abstract findById(id: string): Promise<Order | null>;
  abstract create(data: NewOrder, tx?: Prisma.TransactionClient): Promise<Order>;
}

@Injectable()
export class PrismaOrdersRepository implements OrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.order.findUnique({ where: { id }, include: { items: true } });
  }

  create(data: NewOrder, tx: Prisma.TransactionClient = this.prisma) {
    return tx.order.create({ data: { customerId: data.customerId, totalCents: data.totalCents, items: { create: data.items } } });
  }
}

// orders.module.ts: the abstract class is the injection token
@Module({
  providers: [OrdersService, { provide: OrdersRepository, useClass: PrismaOrdersRepository }],
})
export class OrdersModule {}`,
      },
    },
    {
      title: "Prisma transactions: nested writes, batch and interactive",
      body: `Prisma gives you three levels of atomicity:

1. **Nested writes** (\`order.create({ data: { items: { create: [...] } } })\`) are always transactional. Prefer them when one model owns the others.
2. **Batch** \`$transaction([q1, q2])\` runs independent queries in one transaction. Queries cannot depend on each other's results.
3. **Interactive** \`$transaction(async (tx) => { ... }, options)\` allows reads, logic and writes in between. Options: \`isolationLevel\` (\`ReadCommitted\` is PostgreSQL's default; \`RepeatableRead\`, \`Serializable\`), \`maxWait\` (time to acquire a connection, default 2000 ms) and \`timeout\` (total run time, default 5000 ms).

Keep interactive transactions short: they hold a pooled connection and row locks for their whole duration. **Never call HTTP APIs** (payment providers, e-mail) inside one; do that before or after, or record an outbox row.

To share one transaction across several repositories, pass \`tx\` explicitly as above, or use \`@nestjs-cls/transactional\` with its Prisma adapter, which stores the transaction client in async-local storage and exposes a \`@Transactional()\` decorator and a \`TransactionHost\`.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.service.ts",
        code: `async place(customerId: string, items: { productId: string; qty: number }[]) {
  return this.prisma.$transaction(
    async (tx) => {
      let totalCents = 0;
      for (const { productId, qty } of items) {
        // Conditional decrement: the WHERE re-checks stock under a row lock
        const res = await tx.product.updateMany({
          where: { id: productId, stock: { gte: qty } },
          data: { stock: { decrement: qty } },
        });
        if (res.count === 0) throw new ConflictException(\`Insufficient stock for \${productId}\`);
        const p = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { priceCents: true } });
        totalCents += p.priceCents * qty;
      }
      return this.orders.create({ customerId, totalCents, items: [] }, tx);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, maxWait: 2000, timeout: 5000 },
  );
}`,
      },
    },
    {
      title: "Isolation levels and retrying serialization failures",
      body: `| Level | Prevents | Cost |
|---|---|---|
| Read Committed (default) | dirty reads | lost updates possible with read-then-write code |
| Repeatable Read | non-repeatable reads; PostgreSQL also prevents phantoms | concurrent updates of the same row fail with \`40001\` |
| Serializable | all anomalies, including write skew | more aborts with \`40001\` under contention |

Under Read Committed, prefer **atomic statements** (\`stock = stock - 1 WHERE stock >= 1\`) or explicit row locks (\`SELECT ... FOR UPDATE\` through \`$queryRaw\` in Prisma, \`lock: { mode: 'pessimistic_write' }\` in TypeORM). When you choose Repeatable Read or Serializable, aborts are **expected**: catch Prisma \`P2034\` (or PostgreSQL \`40001\` / deadlock \`40P01\`) and re-run the *whole* transaction a few times with jittered backoff. Only retry the transaction body, never side effects that already happened outside it.`,
    },
    {
      title: "Migrations with Prisma Migrate",
      body: `Workflow:

1. Edit \`schema.prisma\`, run \`npx prisma migrate dev --name add_product_sku\`. Prisma writes SQL, applies it to the dev database and regenerates the client. Use \`--create-only\` to edit the SQL first (data backfills, custom indexes, check constraints Prisma cannot express).
2. Commit the migration folder. Never edit a migration that has been applied anywhere else: its checksum is stored in \`_prisma_migrations\` and drift is reported.
3. In the pipeline, run \`npx prisma migrate deploy\` **once per release** (a Kubernetes Job or pipeline step), not in every pod's start command. It never resets data and never generates new migrations.
4. \`prisma migrate resolve --applied|--rolled-back <name>\` repairs history after a failed production migration that you fixed manually.

For zero-downtime changes use **expand and contract**: add the new column (nullable), deploy code that writes both, backfill in batches, switch reads, then drop the old column in a later release. A one-step rename breaks the pods still running the previous version during a rolling deploy.`,
      code: {
        language: "bash",
        code: `npx prisma migrate dev --name add_product_sku          # local: generate + apply
npx prisma migrate dev --create-only --name backfill   # write SQL, edit, then apply
npx prisma migrate status                              # what is pending / drifted
npx prisma migrate deploy                              # CI/CD: apply pending only`,
      },
    },
    {
      title: "TypeORM with @nestjs/typeorm",
      body: `TypeORM describes tables with decorated classes. \`TypeOrmModule.forRootAsync()\` creates the \`DataSource\`; \`TypeOrmModule.forFeature([Order])\` registers repositories that you inject with \`@InjectRepository(Order)\`.

- Relations: \`@ManyToOne\` owns the foreign key (add \`@JoinColumn\`), \`@OneToMany\` is its inverse, \`@ManyToMany\` + \`@JoinTable\` creates the join table. Load relations explicitly with \`relations: { items: true }\` or the query builder; avoid \`eager: true\` and lazy \`Promise\` relations in APIs, they hide N+1 queries.
- Transactions: \`this.dataSource.transaction(async (manager) => { ... })\` gives an \`EntityManager\` bound to one connection; use \`manager.getRepository(Order)\` inside it, not the injected repository. \`QueryRunner\` gives manual \`startTransaction\` / \`commitTransaction\` / \`rollbackTransaction\` and must always be \`release()\`d.
- Migrations: \`synchronize: true\` is for throwaway prototypes only. In real projects set \`synchronize: false\`, generate migrations with \`npx typeorm migration:generate src/migrations/AddSku -d dist/data-source.js\` and apply them with \`migration:run\`.

**Prisma or TypeORM?** Prisma: schema-first, generated fully typed client, excellent migrations, less control over SQL shape (use \`$queryRaw\`/TypedSQL for the rest). TypeORM: classes and decorators that feel native in Nest, query builder, pessimistic locks and Active Record or Data Mapper styles, but weaker type safety for partial selects and relations. Both work well with Nest 11; pick one per service.`,
      code: {
        language: "typescript",
        filename: "src/orders/order.entity.ts",
        code: `@Entity({ name: "orders" })
export class Order {
  @PrimaryGeneratedColumn("uuid") id: string;

  @ManyToOne(() => Customer, (c) => c.orders, { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "customer_id" })
  customer: Customer;

  @OneToMany(() => OrderItem, (i) => i.order, { cascade: ["insert"] })
  items: OrderItem[];

  @Column({ name: "total_cents", type: "integer" }) totalCents: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt: Date;
}`,
      },
    },
  ],

  syntax: {
    body: "The most common shapes side by side (display only: decorators are not runnable in the browser sandbox).",
    code: {
      language: "typescript",
      code: `// Prisma: batch and interactive transactions
await prisma.$transaction([prisma.auditLog.create({ data }), prisma.user.update({ where, data })]);
await prisma.$transaction(async (tx) => { /* use tx only */ }, { isolationLevel: "Serializable", timeout: 5000 });

// TypeORM: module setup, repository injection, transaction
TypeOrmModule.forRootAsync({
  inject: [ConfigService],
  useFactory: (c: ConfigService) => ({
    type: "postgres", url: c.getOrThrow("DATABASE_URL"),
    autoLoadEntities: true, synchronize: false,
  }),
});
constructor(@InjectRepository(Order) private readonly orders: Repository<Order>, private readonly dataSource: DataSource) {}
await this.dataSource.transaction(async (manager) => { await manager.getRepository(Order).save(order); });`,
    },
  },

  examples: [
    {
      id: "repository-swap",
      title: "A service that depends on a repository interface",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `interface Product { id: number; name: string; stock: number }

interface ProductsRepository {
  findById(id: number): Promise<Product | undefined>;
  save(p: Product): Promise<Product>;
}

// The in-memory implementation used in unit tests
class InMemoryProductsRepository implements ProductsRepository {
  private rows = new Map<number, Product>();
  async findById(id: number) {
    const row = this.rows.get(id);
    return row ? { ...row } : undefined;
  }
  async save(p: Product) {
    this.rows.set(p.id, { ...p });
    return { ...p };
  }
}

// The service only knows the interface; Nest would inject PrismaProductsRepository in production
class ProductsService {
  constructor(private readonly repo: ProductsRepository) {}

  async restock(id: number, qty: number) {
    if (qty <= 0) throw new Error("Quantity must be positive");
    const product = await this.repo.findById(id);
    if (!product) throw new Error("Product " + id + " not found");
    product.stock += qty;
    return this.repo.save(product);
  }
}

const repo = new InMemoryProductsRepository();
await repo.save({ id: 1, name: "Mug", stock: 2 });
const service = new ProductsService(repo);

console.log(await service.restock(1, 3));
for (const [id, qty] of [[9, 1], [1, 0]]) {
  try {
    await service.restock(id, qty);
  } catch (err) {
    console.log(err.message);
  }
}`,
      expectedOutput: `{ id: 1, name: 'Mug', stock: 5 }
Product 9 not found
Quantity must be positive`,
      explanation: "The service is tested without a database because the repository is passed in through the constructor, exactly what Nest's DI does with `{ provide: ProductsRepository, useClass: PrismaProductsRepository }`. Copies (`{ ...row }`) imitate a real database: mutating a returned object does not change stored data until `save` is called.",
    },
    {
      id: "transaction-rollback",
      title: "Why multi-step writes need a transaction",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of a database with transactions: work on a copy, commit or discard it.
class FakeDb {
  constructor(state) { this.state = state; }
  async transaction(fn) {
    const draft = structuredClone(this.state); // BEGIN
    const result = await fn(draft);            // throws => draft is discarded (ROLLBACK)
    this.state = draft;                        // COMMIT
    return result;
  }
}

function reserve(state, items) {
  for (const { sku, qty } of items) {
    const p = state.products[sku];
    if (p.stock < qty) throw new Error("Insufficient stock for " + sku);
    p.stock -= qty;
  }
  state.orders.push({ id: state.orders.length + 1, items });
}

const initial = () => ({ products: { MUG: { stock: 5 }, TEE: { stock: 1 } }, orders: [] });
const items = [{ sku: "MUG", qty: 2 }, { sku: "TEE", qty: 3 }];

// 1. Without a transaction: the MUG decrement is already written when TEE fails
const noTx = initial();
try { reserve(noTx, items); } catch (err) { console.log("no tx:", err.message); }
console.log("MUG stock after failure:", noTx.products.MUG.stock);

// 2. With a transaction: all or nothing
const db = new FakeDb(initial());
try { await db.transaction(async (tx) => reserve(tx, items)); } catch (err) { console.log("tx:", err.message); }
console.log("MUG stock after rollback:", db.state.products.MUG.stock);

await db.transaction(async (tx) => reserve(tx, [{ sku: "MUG", qty: 2 }, { sku: "TEE", qty: 1 }]));
console.log(db.state.products, db.state.orders.length);`,
      expectedOutput: `no tx: Insufficient stock for TEE
MUG stock after failure: 3
tx: Insufficient stock for TEE
MUG stock after rollback: 5
{ MUG: { stock: 3 }, TEE: { stock: 0 } } 1`,
      explanation: "PostgreSQL does not literally copy data (it uses MVCC row versions), but the observable contract is the same: inside `prisma.$transaction(async (tx) => ...)` either every write commits or none does. Note the rule this model makes obvious: writes must go through `tx`; anything written through the outer client is outside the transaction and is not rolled back.",
    },
    {
      id: "serialization-retry",
      title: "Retrying a transaction after a serialization failure",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class DbError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const RETRYABLE = new Set(["P2034", "40001", "40P01"]); // Prisma write conflict, serialization failure, deadlock

async function withTxRetry(run, { retries = 3, baseMs = 5 } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run(attempt);
    } catch (err) {
      if (!RETRYABLE.has(err.code) || attempt > retries) throw err;
      const delay = baseMs * 2 ** (attempt - 1); // add random jitter in production
      console.log("attempt " + attempt + " failed with " + err.code + ", retrying in " + delay + "ms");
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}

// Simulated transaction body: conflicts twice, then commits
let conflicts = 2;
const result = await withTxRetry(async (attempt) => {
  if (conflicts-- > 0) throw new DbError("P2034", "Transaction failed due to a write conflict or a deadlock");
  return { committed: true, attempt };
});
console.log(result);

// Non-retryable errors (e.g. unique violation) are rethrown immediately
try {
  await withTxRetry(async () => { throw new DbError("P2002", "Unique constraint failed on the fields: (email)"); });
} catch (err) {
  console.log("gave up:", err.code);
}`,
      expectedOutput: `attempt 1 failed with P2034, retrying in 5ms
attempt 2 failed with P2034, retrying in 10ms
{ committed: true, attempt: 3 }
gave up: P2002`,
      explanation: "Wrap the *whole* `prisma.$transaction(...)` call, so every retry starts a fresh transaction that re-reads current data. Only conflict-type errors are retried; constraint violations such as `P2002` and validation errors are permanent and are rethrown on the first attempt. In production, add random jitter to the delay so conflicting requests do not retry in lockstep.",
    },
    {
      id: "typeorm-service",
      title: "Real-world: TypeORM service with relations, a pessimistic lock and a migration",
      level: "real-world",
      language: "typescript",
      code: `// src/orders/orders.service.ts
@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    private readonly dataSource: DataSource,
  ) {}

  findOne(id: string) {
    return this.orders.findOne({ where: { id }, relations: { items: { product: true }, customer: true } });
  }

  async place(customerId: string, lines: { productId: string; qty: number }[]) {
    return this.dataSource.transaction(async (manager) => {
      const products = manager.getRepository(Product);
      const items: OrderItem[] = [];
      // Lock rows in a consistent order (by id) to avoid deadlocks between concurrent checkouts
      for (const line of [...lines].sort((a, b) => a.productId.localeCompare(b.productId))) {
        const p = await products.findOne({ where: { id: line.productId }, lock: { mode: "pessimistic_write" } });
        if (!p || p.stock < line.qty) throw new ConflictException("Insufficient stock");
        p.stock -= line.qty;
        await products.save(p);
        items.push(manager.create(OrderItem, { product: p, quantity: line.qty, unitPriceCents: p.priceCents }));
      }
      const totalCents = items.reduce((s, i) => s + i.unitPriceCents * i.quantity, 0);
      return manager.save(Order, manager.create(Order, { customer: { id: customerId }, items, totalCents }));
    });
  }
}

// src/migrations/1765000000000-AddProductSku.ts (generated, then reviewed)
export class AddProductSku1765000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(\`ALTER TABLE "products" ADD "sku" varchar(32)\`);
    await q.query(\`CREATE UNIQUE INDEX "UQ_products_sku" ON "products" ("sku")\`);
  }
  async down(q: QueryRunner) {
    await q.query(\`DROP INDEX "UQ_products_sku"\`);
    await q.query(\`ALTER TABLE "products" DROP COLUMN "sku"\`);
  }
}`,
      explanation: "`lock: { mode: 'pessimistic_write' }` issues `SELECT ... FOR UPDATE`, so a second checkout for the same product waits until the first commits. Sorting lines by id makes every transaction take locks in the same order, which prevents deadlocks. `cascade: ['insert']` on `Order.items` saves the items together with the order. The migration is generated by `typeorm migration:generate`, reviewed, committed and applied in the pipeline with `typeorm migration:run -d dist/data-source.js`.",
    },
  ],

  visualization: {
    id: "db-transactions",
    caption: "Step through two concurrent transactions. Notice how the second one either waits for the row lock or is aborted with a serialization failure, which is exactly the case the retry helper in this lesson handles.",
  },

  internals: `**Prisma interactive transactions** are managed by the query engine (in Prisma 7, the TypeScript query compiler working through a driver adapter such as \`@prisma/adapter-pg\`). \`$transaction(fn)\` reserves one connection, sends \`BEGIN\` (plus \`SET TRANSACTION ISOLATION LEVEL\` when requested) and returns a client whose queries carry the transaction id so they run on that connection. A timer enforces \`timeout\`; when it fires, the transaction is rolled back and later queries on \`tx\` fail. This is why a slow external call inside the callback turns into "Transaction already closed" errors under load.

**PostgreSQL** implements isolation with MVCC: each transaction sees a snapshot; \`UPDATE\` creates a new row version and takes a row lock. Under Read Committed, a blocked \`UPDATE ... WHERE stock >= 1\` re-evaluates its \`WHERE\` against the newly committed row after the lock is released, which is why conditional updates are safe without higher isolation. Under Serializable, SSI tracks read/write dependencies and aborts one transaction with \`40001\` when a cycle could produce a non-serial result.

**Migration tables**: Prisma stores each applied migration's name, SHA-256 checksum, start and finish time in \`_prisma_migrations\`; \`migrate deploy\` compares folder names with that table and applies missing ones in lexical (timestamp) order. TypeORM stores \`timestamp\` and \`name\` in \`migrations\` and runs pending classes' \`up()\`, by default all in one transaction (\`transaction: 'all'\`).`,

  mistakes: [
    {
      title: "Using the outer client inside an interactive transaction",
      explanation: "Queries made with `this.prisma` inside the callback run on a different connection, outside the transaction. They are not rolled back, and they can even deadlock against the transaction's own locks.",
      wrong: { language: "typescript", code: `await this.prisma.$transaction(async (tx) => {
  await tx.order.create({ data });
  await this.prisma.product.update({ where: { id }, data: { stock: { decrement: 1 } } }); // outside!
});` },
      right: { language: "typescript", code: `await this.prisma.$transaction(async (tx) => {
  await tx.order.create({ data });
  await tx.product.update({ where: { id }, data: { stock: { decrement: 1 } } });
});` },
    },
    {
      title: "Calling external services inside a transaction",
      explanation: "A payment or e-mail call can take seconds and cannot be rolled back. The transaction holds a pooled connection and row locks the whole time, and may hit its timeout and roll back after the payment was taken. Call external services before or after, and use an outbox row for follow-up work.",
    },
    {
      title: "synchronize: true outside a throwaway prototype",
      explanation: "TypeORM then alters tables on every boot to match the entities. Renaming a property is interpreted as drop + add, deleting the column's data. Use generated, reviewed migrations with `synchronize: false` everywhere that holds real data.",
      wrong: { language: "typescript", code: `TypeOrmModule.forRoot({ type: "postgres", url, autoLoadEntities: true, synchronize: true })` },
      right: { language: "typescript", code: `TypeOrmModule.forRoot({ type: "postgres", url, autoLoadEntities: true, synchronize: false, migrations: ["dist/migrations/*.js"] })` },
    },
    {
      title: "Renaming a column in one migration during a rolling deploy",
      explanation: "Old pods still query the old column name while new pods start. Use expand and contract: add the new column, dual-write, backfill, switch reads, and drop the old column in a later release.",
    },
  ],

  bestPractices: [
    "Introduce repositories for aggregates with real invariants; inject `PrismaService` directly for simple CRUD rather than writing pass-through wrappers.",
    "Use an abstract class or a `Symbol` token so services depend on the repository contract, and provide an in-memory implementation in unit tests.",
    "Prefer nested writes and single conditional statements; reach for interactive transactions when logic must sit between reads and writes.",
    "Keep transactions short, never call external APIs inside them, and set explicit `timeout` / `maxWait` values.",
    "Retry the whole transaction on `P2034` / `40001` / `40P01` with a bounded number of jittered attempts.",
    "Commit every migration, never edit an applied one, run `migrate deploy` (or `migration:run`) once per release in the pipeline, and use expand-and-contract for breaking changes.",
  ],

  interview: [
    {
      question: "How do you make two repositories participate in the same transaction in NestJS with Prisma?",
      answer: "Either pass the transaction client explicitly (`repo.create(data, tx)` with `tx: Prisma.TransactionClient` defaulting to the normal client), or use `@nestjs-cls/transactional` with the Prisma adapter: it stores the active transaction client in AsyncLocalStorage, the `@Transactional()` decorator starts the transaction, and repositories use `TransactionHost.tx`, which resolves to the transaction client inside a transaction and the normal client outside. Either way, every query must use the transaction-bound client.",
      level: "advanced",
    },
    {
      question: "Read Committed, Repeatable Read or Serializable for checkout?",
      answer: "Read Committed with atomic conditional updates (`UPDATE ... SET stock = stock - $1 WHERE id = $2 AND stock >= $1`) or `SELECT ... FOR UPDATE` is usually enough and has the fewest aborts. Serializable is the simplest correct choice when the logic involves read-then-decide across several rows (write skew, e.g. \"at most 3 active promotions\"), but then the code must retry on serialization failures. The answer should mention the trade-off between locking/aborts and the complexity of reasoning about anomalies.",
      level: "advanced",
    },
    {
      question: "What is the difference between `prisma migrate dev` and `prisma migrate deploy`?",
      answer: "`migrate dev` is for development: it detects schema changes, generates a new migration, applies it, may prompt to reset the database on drift, and regenerates the client. `migrate deploy` is for staging and production: it only applies already-committed pending migrations in order, never generates SQL and never resets data. It should run once per release, typically as a pipeline step or Kubernetes Job.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "migration-plan",
      title: "Plan a migration run like `migrate deploy`",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `planMigrations(available, applied)`.\n\n- `available`: migration files in the repo, `[{ name, checksum }]`, in any order.\n- `applied`: rows from the history table, `[{ name, checksum }]`.\n\nReturn `{ pending, modified, missing }`:\n- `pending`: names in `available` but not in `applied`, **sorted ascending** (names start with a timestamp).\n- `modified`: names present in both whose checksums differ, sorted ascending.\n- `missing`: names in `applied` that no longer exist in `available`, sorted ascending.",
      requirements: ["Accept unsorted input", "Return three sorted arrays", "Do not mutate the inputs"],
      input: `planMigrations([{ name: "002_b", checksum: "x" }, { name: "001_a", checksum: "a" }], [{ name: "001_a", checksum: "a" }])`,
      expectedOutput: `{ pending: ["002_b"], modified: [], missing: [] }`,
      starter: `function planMigrations(available, applied) {
  const done = applied.map((m) => m.name);
  return { pending: available.filter((m) => !done.includes(m.name)).map((m) => m.name), modified: [], missing: [] };
}
`,
      hints: [
        "Build a `Map` from name to checksum for each input.",
        "Iterate `available` for pending and modified, and `applied` for missing; sort each result with `[...arr].sort()`.",
      ],
      tests: [
        { description: "pending only, sorted", call: `planMigrations([{ name: "20250302_b", checksum: "b" }, { name: "20250101_a", checksum: "a" }, { name: "20250201_c", checksum: "c" }], [{ name: "20250101_a", checksum: "a" }])`, expected: { pending: ["20250201_c", "20250302_b"], modified: [], missing: [] } },
        { description: "detects an edited migration", call: `planMigrations([{ name: "001", checksum: "new" }], [{ name: "001", checksum: "old" }])`, expected: { pending: [], modified: ["001"], missing: [] } },
        { description: "detects a deleted migration", call: `planMigrations([{ name: "002", checksum: "b" }], [{ name: "001", checksum: "a" }, { name: "002", checksum: "b" }])`, expected: { pending: [], modified: [], missing: ["001"] } },
        { description: "everything at once", call: `planMigrations([{ name: "003", checksum: "c" }, { name: "001", checksum: "x" }], [{ name: "002", checksum: "b" }, { name: "001", checksum: "a" }])`, expected: { pending: ["003"], modified: ["001"], missing: ["002"] }, hidden: true },
      ],
      solution: `function planMigrations(available, applied) {
  const avail = new Map(available.map((m) => [m.name, m.checksum]));
  const done = new Map(applied.map((m) => [m.name, m.checksum]));
  const pending = [];
  const modified = [];
  const missing = [];
  for (const [name, checksum] of avail) {
    if (!done.has(name)) pending.push(name);
    else if (done.get(name) !== checksum) modified.push(name);
  }
  for (const name of done.keys()) if (!avail.has(name)) missing.push(name);
  return { pending: pending.sort(), modified: modified.sort(), missing: missing.sort() };
}`,
      explanation: "This is the comparison `prisma migrate deploy` and `prisma migrate status` perform against `_prisma_migrations`. Pending migrations are applied in name order, which is why migration folders start with a timestamp. A modified or missing migration means history no longer matches the repository; the tools refuse to guess and ask you to resolve it, because silently re-running or skipping SQL could corrupt the schema.",
    },
    {
      kind: "self-check",
      id: "expand-contract-plan",
      title: "Rename a column without downtime",
      difficulty: "hard",
      language: "sql",
      prompt: "The `customers.name` column must become `full_name`. The API runs 6 replicas with rolling deploys and cannot have downtime. Write the sequence of releases: for each, the migration SQL and the application change.",
      requirements: ["At least three releases", "Old and new pods must work against the schema at every step", "Backfill in batches"],
      hints: [
        "At no point may a running pod query a column that does not exist.",
        "Add, dual-write, backfill, switch reads, stop writing old, drop.",
      ],
      checklist: [
        "Release 1 adds `full_name` as a nullable column (no rewrite of the table, no default that locks it)",
        "Release 1 application code writes both `name` and `full_name` but still reads `name`",
        "A batched backfill copies `name` into `full_name` where it is NULL",
        "Release 2 reads `full_name` (and keeps writing both), then a later release stops writing `name`",
        "The final release drops `name` only after no deployed version references it",
      ],
      solution: `-- Release 1 migration (expand)
ALTER TABLE customers ADD COLUMN full_name text;
-- Release 1 app: write name AND full_name, read name.

-- Backfill job (after release 1 is fully rolled out), repeated until 0 rows:
UPDATE customers SET full_name = name
WHERE id IN (SELECT id FROM customers WHERE full_name IS NULL LIMIT 1000);

-- Release 2 migration
ALTER TABLE customers ALTER COLUMN full_name SET NOT NULL;
-- Release 2 app: read full_name, still write both (release 1 pods may still be running during rollout).

-- Release 3 app: write only full_name. (No migration.)

-- Release 4 migration (contract), once no running version uses name:
ALTER TABLE customers DROP COLUMN name;`,
      explanation: "Every release is compatible with the version before it, so a rolling deploy (and a rollback) never meets a schema it cannot handle. In Prisma, each step is a `migrate dev --create-only` migration you edit; `@map(\"full_name\")` lets the Prisma field name differ from the column during the transition.",
    },
  ],

  quiz: [
    {
      id: "q-tx-batch",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "You must read a product's price and then create an order line using that price, atomically. Which Prisma API fits?",
      options: ["`$transaction([read, create])` batch", "Interactive `$transaction(async (tx) => ...)`", "Two separate awaited calls", "`$executeRaw` with `BEGIN` and `COMMIT` strings"],
      answer: 1,
      optionNotes: ["Batch queries cannot use each other's results.", null, "Not atomic.", "Each raw call may use a different pooled connection, so manual BEGIN/COMMIT is unreliable."],
      explanation: "Interactive transactions allow logic between reads and writes on one connection.",
    },
    {
      id: "q-p2034",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "When a Serializable transaction fails with Prisma error `P2034`, the correct response is usually to retry the whole transaction.",
      answer: true,
      explanation: "Serialization failures and deadlocks are transient: re-running the transaction against the new committed state normally succeeds.",
    },
    {
      id: "q-migrate-prod",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Which command belongs in the production deployment pipeline?",
      options: ["`prisma migrate dev`", "`prisma db push`", "`prisma migrate deploy`", "`prisma migrate reset`"],
      answer: 2,
      optionNotes: ["Generates migrations and may reset the database; development only.", "Syncs the schema without migration history; prototyping only.", null, "Drops all data."],
      explanation: "`migrate deploy` applies committed pending migrations and nothing else.",
    },
    {
      id: "q-typeorm-tx",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Why is the stock update below not rolled back when saving the order fails?",
      code: { language: "typescript", code: `await this.dataSource.transaction(async (manager) => {
  await this.productsRepo.decrement({ id }, "stock", 1);
  await manager.save(Order, order); // throws
});` },
      options: ["`decrement` is not supported in transactions", "The injected `productsRepo` is not bound to the transaction's `manager`", "TypeORM transactions only roll back inserts", "The callback must return a value"],
      answer: 1,
      explanation: "Use `manager.getRepository(Product)` (or `manager.decrement(Product, ...)`) inside the callback; the injected repository uses another connection.",
    },
    {
      id: "q-token",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "TypeScript interfaces do not exist at runtime. Besides a `Symbol`/string token, what kind of class can serve directly as an injection token for a repository contract? (one word, e.g. `____ class`)",
      accepted: ["abstract", "abstract class"],
      explanation: "An abstract class exists at runtime, so `{ provide: OrdersRepository, useClass: PrismaOrdersRepository }` works without `@Inject()`.",
    },
  ],

  recap: [
    "Repositories hide ORM details behind an intention-revealing contract injected via an abstract class or token.",
    "Prisma atomicity: nested writes, batch `$transaction([...])`, interactive `$transaction(fn, { isolationLevel, timeout })`; always use `tx` inside.",
    "Prefer conditional updates or row locks under Read Committed; retry the whole transaction on `P2034`/`40001`/`40P01` at higher isolation.",
    "`migrate dev` generates, `migrate deploy` applies; commit migrations, never edit applied ones, expand and contract for breaking changes.",
    "TypeORM: `forRootAsync` + `forFeature` + `@InjectRepository`, `dataSource.transaction(manager => ...)`, `synchronize: false` with generated migrations.",
  ],

  flashcards: [
    { id: "fc-tx-defaults", kind: "definition", front: "Prisma interactive transaction defaults?", back: "`maxWait` 2000 ms to get a connection, `timeout` 5000 ms total; isolation = database default (Read Committed on PostgreSQL)." },
    { id: "fc-p2034", kind: "concept", front: "What does Prisma `P2034` mean?", back: "Transaction failed due to a write conflict or deadlock; retry the whole transaction." },
    { id: "fc-expand", kind: "concept", front: "Expand and contract?", back: "Zero-downtime schema change: add new structure, dual-write, backfill, switch reads, remove old structure in a later release." },
    { id: "fc-typeorm-sync", kind: "mistake", front: "Why not `synchronize: true` in production?", back: "TypeORM alters tables on boot; a renamed property becomes drop + add and data is lost. Use migrations." },
  ],

  references: [
    { label: "NestJS: Prisma recipe", url: "https://docs.nestjs.com/recipes/prisma" },
    { label: "NestJS: Database (TypeORM)", url: "https://docs.nestjs.com/techniques/database" },
    { label: "Prisma: Transactions and batch queries", url: "https://www.prisma.io/docs/orm/prisma-client/queries/transactions" },
    { label: "Prisma Migrate: development and production", url: "https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production" },
    { label: "TypeORM: Migrations", url: "https://typeorm.io/docs/advanced-topics/migrations" },
    { label: "PostgreSQL 17: Transaction isolation", url: "https://www.postgresql.org/docs/17/transaction-iso.html" },
    { label: "@nestjs-cls/transactional", url: "https://papooch.github.io/nestjs-cls/plugins/available-plugins/transactional" },
  ],
};

export default transactionsMigrationsTypeorm;
