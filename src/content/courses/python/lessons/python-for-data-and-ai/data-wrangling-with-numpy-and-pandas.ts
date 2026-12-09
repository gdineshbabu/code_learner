import type { Lesson } from "@/types/content";

const dataWranglingWithNumpyAndPandas: Lesson = {
  slug: "data-wrangling-with-numpy-and-pandas",
  title: "Data Wrangling: httpx, NumPy, pandas and Polars",
  level: "advanced",
  minutes: 60,
  summary: "Fetch data over HTTP safely with httpx, compute on it with vectorised NumPy arrays, and clean, join and aggregate tables with pandas (and Polars), moving from notebook exploration to reproducible scripts.",
  objectives: [
    "Call HTTP APIs with httpx using explicit timeouts, status checks and a reusable client",
    "Explain NumPy's dtype/shape model, vectorisation and broadcasting, and why arrays beat lists for numeric work",
    "Load, filter, transform, join and aggregate tabular data with pandas, handling missing values explicitly",
    "Decide when Polars or a notebook is the right tool, and turn exploration into a production script",
  ],
  keyConcepts: ["httpx.Client", "Timeouts", "raise_for_status", "ndarray", "dtype and shape", "Vectorisation", "Broadcasting", "Boolean masks", "DataFrame", "groupby/agg", "merge", "NaN", "Copy-on-Write", "Parquet", "Polars lazy API", "Jupyter"],

  what: `Most data and AI work in Python follows the same loop: **get data** (an HTTP API, a CSV export, a database), **reshape and clean it**, **compute** over it, and **write results** somewhere. Three libraries dominate that loop:

- **httpx**: a modern HTTP client with a \`requests\`-like API, sync *and* async support, HTTP/2 and sane timeouts by default.
- **NumPy**: the \`ndarray\`, a fixed-type, contiguous block of numbers with fast vectorised operations. It is the foundation that pandas, scikit-learn, PyTorch and every embedding library build on.
- **pandas**: the \`DataFrame\`, a table of named, typed columns with an index, plus tools to read files, filter, group, join and handle missing data. **Polars** is a newer, Rust-based DataFrame library with a lazy query engine.`,

  why: `Plain Python lists and loops are fine for a few thousand items, but data work routinely means millions of rows. A Python loop pays interpreter overhead for *every element*; NumPy and pandas push the loop into compiled C (or Rust for Polars), routinely running 10 to 100 times faster with a fraction of the memory.

They also encode hard-won correctness rules: explicit missing values (\`NaN\`) instead of silent zeros, typed columns instead of "a list that is mostly numbers", joins that report unmatched keys. And in AI work, embeddings are NumPy arrays, evaluation results are DataFrames and almost every dataset arrives over HTTP, so this toolkit is the everyday glue of LLM applications.`,

  how: `An \`ndarray\` stores a **data buffer** plus metadata: \`dtype\` (e.g. \`int64\`, \`float32\`), \`shape\` (e.g. \`(2, 3)\`) and **strides** (bytes to step along each axis). An operation like \`a * 2\` is dispatched to a compiled **ufunc** that loops over the raw buffer in C, without creating a Python object per element. **Broadcasting** lets arrays of different shapes combine by virtually stretching size-1 dimensions, without copying.

A pandas \`DataFrame\` is a collection of columns (each backed by a NumPy or Arrow array) sharing one **index**. Column operations are vectorised; \`groupby\` splits rows by key, applies an aggregation per group in compiled code and combines the result; \`merge\` performs SQL-style joins using hash tables on the key columns.

httpx keeps a **connection pool** inside an \`httpx.Client\`; each request either reuses an open TCP/TLS connection or opens one, and every phase (connect, read, write, pool wait) is bounded by a timeout (5 seconds by default).`,

  subtopics: [
    {
      title: "HTTP with httpx: timeouts, status checks, clients",
      body: `\`httpx.get(url)\` works for one-off calls, but scripts that make many requests should use **one \`httpx.Client\`** (in a \`with\` block) so connections are pooled and configuration such as \`base_url\`, headers and timeouts is shared.

Three rules prevent most production incidents:

1. **Always have a timeout.** httpx defaults to 5 seconds per phase (unlike \`requests\`, which waits forever by default); tune it with \`httpx.Timeout(10.0, connect=3.0)\`.
2. **Call \`response.raise_for_status()\`.** httpx does *not* raise on 4xx/5xx by itself; without the check you parse an error page as data. It raises \`httpx.HTTPStatusError\` and returns the response on success, so \`r.raise_for_status().json()\` chains.
3. **Catch the right errors.** \`httpx.RequestError\` covers transport failures (DNS, refused connection, \`httpx.TimeoutException\`); \`httpx.HTTPStatusError\` covers bad status codes; both inherit from \`httpx.HTTPError\`.

\`httpx.AsyncClient\` offers the same API with \`await\` for concurrent requests (see the async module).`,
      code: {
        language: "python",
        code: `import httpx

timeout = httpx.Timeout(10.0, connect=3.0)
with httpx.Client(base_url="https://api.example.com", timeout=timeout) as client:
    try:
        users = client.get("/users", params={"page": 1}).raise_for_status().json()
    except httpx.HTTPStatusError as exc:
        print("server said", exc.response.status_code)
    except httpx.RequestError as exc:
        print("network problem:", type(exc).__name__)`,
      },
    },
    {
      title: "NumPy arrays: dtype, shape and vectorised operations",
      body: `An array has exactly one **dtype** for all elements. \`np.array([1, 2, 3])\` is \`int64\`; mix in a float and the whole array becomes \`float64\`. \`shape\` is a tuple of axis lengths; \`reshape\` returns a new view on the same buffer.

Arithmetic, comparisons and math functions (\`np.sqrt\`, \`np.exp\`) apply **element-wise** to whole arrays. Reductions such as \`sum\`, \`mean\`, \`max\` accept \`axis=\`: \`axis=0\` collapses rows (one result per column), \`axis=1\` collapses columns (one result per row).

Note that \`*\` on a *list* repeats it (\`[1, 2] * 2 == [1, 2, 1, 2]\`) while on an array it multiplies each element. Since NumPy 2, scalars repr as \`np.float64(2.0)\` (but print as \`2.0\`); convert with \`float(x)\` before putting them in JSON.`,
      code: {
        language: "python",
        code: `import numpy as np

a = np.array([1, 2, 3])
print(a, a.dtype, a.shape)   # [1 2 3] int64 (3,)
print(a * 2)                 # [2 4 6]
print(a / 2)                 # [0.5 1.  1.5]
print(repr(a.mean()))        # np.float64(2.0)

m = np.arange(6).reshape(2, 3)
print(m.sum(axis=0))         # [3 5 7]
print(m.sum(axis=1))         # [ 3 12]`,
      },
    },
    {
      title: "Broadcasting and boolean masks",
      body: `**Broadcasting** compares shapes from the right; two dimensions are compatible if they are equal or one of them is 1. A \`(2, 3)\` matrix plus a \`(3,)\` row adds the row to every row; a \`(2, 1)\` column scales every column. Incompatible shapes raise \`ValueError: operands could not be broadcast together with shapes (3,) (2,)\`.

A comparison produces a **boolean array** (a mask). Indexing with a mask selects matching elements, \`mask.sum()\` counts \`True\` values, and \`np.where(mask, a, b)\` picks element-wise. Combine masks with \`&\`, \`|\`, \`~\` and **parentheses**, never \`and\`/\`or\` (those try to convert the whole array to one bool and raise).`,
      code: {
        language: "python",
        code: `t = np.array([3, 8, 1, 9])
mask = t > 4
print(mask)                    # [False  True False  True]
print(t[mask], mask.sum())     # [8 9] 2
print(np.where(mask, t, 0))    # [0 8 0 9]
print(t[(t > 2) & (t < 9)])    # [3 8]`,
      },
    },
    {
      title: "pandas DataFrames: load, select, transform, aggregate, join",
      body: `The core moves:

- **Load**: \`pd.read_csv(path, usecols=[...], dtype={...}, parse_dates=[...])\`, \`pd.read_parquet\`, \`pd.read_json\`, \`pd.read_sql\`.
- **Select**: \`df["col"]\` (a Series), \`df[["a", "b"]]\` (a DataFrame), \`df.loc[row_labels, cols]\` by label, \`df.iloc[i, j]\` by position.
- **Filter**: \`df[df["temp"] > 4]\` or \`df.query("temp > 4")\`.
- **Transform**: \`df.assign(new=...)\` returns a new frame; vectorised column arithmetic; \`.str\` and \`.dt\` accessors for text and dates.
- **Aggregate**: \`df.groupby("key").agg(avg=("temp", "mean"), n=("temp", "size"))\` (named aggregation).
- **Join**: \`left.merge(right, on="id", how="left", validate="many_to_one")\`.
- **Write**: \`to_parquet\` (typed, compressed, columnar; needs \`pyarrow\`) rather than CSV for anything another program will read.

**pandas 3** (released in 2026) made **Copy-on-Write** the default and stores text in a dedicated \`str\` dtype; pandas 2.x shows text columns as \`object\`. Under Copy-on-Write, chained assignment such as \`df[df.x > 0]["y"] = 1\` never modifies \`df\`; use \`df.loc[df.x > 0, "y"] = 1\`.`,
    },
    {
      title: "Missing values",
      body: `pandas marks missing data as \`NaN\` (or \`NA\`/\`NaT\` for some dtypes). Aggregations **skip** missing values by default: the mean of \`[25, 40, 15, NaN]\` is \`26.67\`, not \`20.0\`. That is usually what you want, but it must be a decision, not an accident.

Inspect with \`df.isna().sum()\`, then choose: \`dropna(subset=[...])\` to remove incomplete rows, \`fillna({"amount": 0, "name": "unknown"})\` for domain defaults, or keep them and report. A left \`merge\` that cannot find a match also produces \`NaN\`s, which is often the first sign of bad keys.`,
    },
    {
      title: "Polars, notebooks and production scripts",
      body: `**Polars** is a DataFrame library written in Rust with an expression API (\`pl.col("temp").mean()\`), multi-threaded execution and a **lazy** mode: \`pl.scan_csv(...).filter(...).group_by(...).agg(...).collect()\` builds a query plan, optimises it (pushing filters and column selection into the file scan) and only then executes. It is often several times faster than pandas and handles larger-than-memory data in streaming mode. Pick it for new heavy pipelines; pandas still has the largest ecosystem and is what most libraries accept. Note that Polars \`group_by\` does not preserve group order unless you pass \`maintain_order=True\`.

**Jupyter notebooks** are ideal for exploration: run cells, inspect frames, plot. They are poor production artefacts: hidden state from out-of-order execution, awkward diffs, no tests. The usual workflow is to explore in a notebook, then move the logic into functions in a \`.py\` module with a \`main()\`, a CLI entry point and pytest tests, and keep the notebook as a thin caller.`,
    },
  ],

  syntax: {
    body: "The most-used calls, in one place:",
    code: {
      language: "python",
      code: `import httpx
import numpy as np
import pandas as pd

# HTTP
with httpx.Client(base_url=BASE, timeout=10.0, headers={"Authorization": f"Bearer {token}"}) as client:
    data = client.get("/items", params={"limit": 100}).raise_for_status().json()

# NumPy
a = np.array(values, dtype=np.float32)   # create with an explicit dtype
a.shape, a.dtype, a.ndim
a.reshape(-1, 3)                          # -1 = infer this dimension
a.mean(axis=0); a[a > 0]; np.where(a > 0, a, 0)

# pandas
df = pd.read_csv("sales.csv", parse_dates=["ordered_at"])
df = pd.DataFrame(data)                   # list of dicts -> DataFrame
df[df["amount"] > 100]
df.assign(total=df["qty"] * df["price"])
df.groupby("region").agg(revenue=("total", "sum"), orders=("id", "count"))
df.merge(customers, on="customer_id", how="left", validate="many_to_one")
df.isna().sum(); df.fillna({"amount": 0}); df.dropna(subset=["amount"])
df.to_parquet("sales.parquet", index=False)`,
    },
  },

  examples: [
    {
      id: "numpy-vectorised",
      title: "Lists vs arrays: element-wise maths and shapes",
      level: "basic",
      language: "python",
      code: `import numpy as np

prices = [10.0, 20.0, 30.0]
print(prices * 2)                 # [10.0, 20.0, 30.0, 10.0, 20.0, 30.0]  (list repetition!)

p = np.array(prices)
print(p * 2)                      # [20. 40. 60.]
print(p * 1.2 - 1)                # [11. 23. 35.]
print(p.dtype, p.shape)           # float64 (3,)

m = np.arange(6).reshape(2, 3)
print(m)
# [[0 1 2]
#  [3 4 5]]
print(m + np.array([10, 20, 30]))  # add a row to every row
# [[10 21 32]
#  [13 24 35]]
print(m * np.array([[1], [10]]))   # scale each row by a column vector
# [[ 0  1  2]
#  [30 40 50]]`,
      explanation: "The same `*` means repetition for lists and multiplication for arrays, a common source of confusion when converting code. The two broadcasting cases show the rule: shapes are aligned from the right, and size-1 or missing dimensions are stretched. Note NumPy's print format: no commas, floats padded to a common width, `1.` for whole floats.",
    },
    {
      id: "numpy-normalise",
      title: "Standardising columns with broadcasting (z-scores)",
      level: "intermediate",
      language: "python",
      code: `import numpy as np

# rows = students, columns = two exams
scores = np.array([[90., 80.],
                   [70., 60.],
                   [80., 100.]])

means = scores.mean(axis=0)            # per column
stds = scores.std(axis=0)
z = (scores - means) / stds            # (3, 2) - (2,) broadcasts per column

print(means)        # [80. 80.]
print(z.round(2))
# [[ 1.22  0.  ]
#  [-1.22 -1.22]
#  [ 0.    1.22]]

top = scores[:, 0] >= 80               # boolean mask on the first exam
print(scores[top, 1])                  # second-exam scores of those students: [ 80. 100.]`,
      explanation: "`axis=0` reduces down the rows, giving one mean per column, shape `(2,)`. Subtracting a `(2,)` array from a `(3, 2)` array broadcasts it to every row, so no loop is needed. The same pattern (subtract mean, divide by std, or divide by the vector norm) is how embedding vectors are normalised before similarity search. Masks can index one axis while a slice indexes another.",
    },
    {
      id: "pandas-basics",
      title: "A DataFrame: filter, assign and group",
      level: "intermediate",
      language: "python",
      code: `import pandas as pd

df = pd.DataFrame({"city": ["Oslo", "Lima", "Oslo"], "temp": [3.5, 19.0, 4.5]})
print(df)
#    city  temp
# 0  Oslo   3.5
# 1  Lima  19.0
# 2  Oslo   4.5

print(df[df["temp"] > 4])
#    city  temp
# 1  Lima  19.0
# 2  Oslo   4.5

print(df.assign(temp_f=df["temp"] * 9 / 5 + 32))
#    city  temp  temp_f
# 0  Oslo   3.5    38.3
# 1  Lima  19.0    66.2
# 2  Oslo   4.5    40.1

print(df.groupby("city")["temp"].mean())
# city
# Lima    19.0
# Oslo     4.0
# Name: temp, dtype: float64

print(df.groupby("city").agg(avg=("temp", "mean"), n=("temp", "size")))
#        avg  n
# city
# Lima  19.0  1
# Oslo   4.0  2`,
      explanation: "Filtering keeps the original index labels (1 and 2), which is how pandas lets you trace rows back to their source. `assign` returns a new DataFrame and leaves `df` untouched. A single-column `groupby` returns a Series named after the column and indexed by the group key (sorted by default); named aggregation returns a DataFrame with readable column names, which is the form to prefer in reports.",
    },
    {
      id: "pandas-merge-missing",
      title: "Joining tables and handling missing values deliberately",
      level: "advanced",
      language: "python",
      code: `import pandas as pd

orders = pd.DataFrame({
    "order_id": [1, 2, 3, 4],
    "customer_id": [10, 20, 10, 30],
    "amount": [25.0, 40.0, 15.0, None],
})
customers = pd.DataFrame({"customer_id": [10, 20], "name": ["Ada", "Linus"]})

merged = orders.merge(customers, on="customer_id", how="left", validate="many_to_one")
print(merged)
#    order_id  customer_id  amount   name
# 0         1           10    25.0    Ada
# 1         2           20    40.0  Linus
# 2         3           10    15.0    Ada
# 3         4           30     NaN    NaN

print(merged.isna().sum())
# order_id       0
# customer_id    0
# amount         1
# name           1
# dtype: int64

print(merged["amount"].sum(), merged["amount"].mean())   # 80.0 26.666666666666668

clean = merged.fillna({"amount": 0, "name": "unknown"})
print(clean.loc[3, "amount"], clean.loc[3, "name"])      # 0.0 unknown`,
      explanation: "`how=\"left\"` keeps every order; customer 30 has no match so `name` is `NaN`, which `isna().sum()` surfaces immediately. `validate=\"many_to_one\"` makes pandas raise `MergeError` if `customers` ever contains duplicate ids, which would silently duplicate orders and inflate revenue. Note that `mean()` skipped the missing amount (80 / 3, not 80 / 4). Whether a missing amount means 0 or \"unknown\" is a business decision; `fillna` with a dict makes it explicit per column.",
    },
    {
      id: "api-to-parquet",
      title: "Real-world: paginated API to a typed Parquet file",
      level: "real-world",
      language: "python",
      filename: "fetch_orders.py",
      code: `"""Fetch all orders from a paginated JSON API and write a daily revenue report."""
import os
import sys

import httpx
import pandas as pd

BASE_URL = os.environ.get("ORDERS_API", "https://api.example.com")


def fetch_all(client: httpx.Client, path: str, page_size: int = 500) -> list[dict]:
    rows: list[dict] = []
    page = 1
    while True:
        batch = client.get(path, params={"page": page, "per_page": page_size}).raise_for_status().json()
        rows.extend(batch["items"])
        if not batch.get("next_page"):
            return rows
        page = batch["next_page"]


def build_report(rows: list[dict]) -> pd.DataFrame:
    df = pd.DataFrame(rows)
    df["ordered_at"] = pd.to_datetime(df["ordered_at"], utc=True)
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce")   # bad values -> NaN
    bad = df["amount"].isna().sum()
    if bad:
        print(f"warning: {bad} orders with unparseable amount", file=sys.stderr)
    return (
        df.dropna(subset=["amount"])
          .assign(day=lambda d: d["ordered_at"].dt.date)
          .groupby("day")
          .agg(revenue=("amount", "sum"), orders=("id", "count"))
          .reset_index()
    )


def main() -> int:
    timeout = httpx.Timeout(15.0, connect=5.0)
    headers = {"Authorization": f"Bearer {os.environ['ORDERS_TOKEN']}"}
    try:
        with httpx.Client(base_url=BASE_URL, timeout=timeout, headers=headers) as client:
            rows = fetch_all(client, "/orders")
    except httpx.HTTPError as exc:
        print(f"fetch failed: {exc}", file=sys.stderr)
        return 1
    report = build_report(rows)
    report.to_parquet("daily_revenue.parquet", index=False)
    print(f"wrote {len(report)} days from {len(rows)} orders")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())`,
      explanation: "This is the shape of a production data script: configuration from the environment, one pooled client with explicit timeouts, `raise_for_status` on every page, coercion of dirty values to `NaN` with a visible warning instead of a crash or silent zero, a pure `build_report` function that is easy to unit-test with a hand-made list of dicts, and Parquet output that preserves dtypes (timestamps stay timestamps). Running it prints something like `wrote 30 days from 4812 orders` (the numbers depend on your data) and exits with status 0, or prints `fetch failed: ...` and exits with 1.",
    },
  ],

  internals: `**Why arrays are fast.** A Python list of floats is an array of pointers to separate \`float\` objects (24 bytes each plus the 8-byte pointer), scattered in memory. Summing it means, per element, following a pointer, checking the type and dispatching \`__add__\`. A NumPy \`float64\` array is one contiguous buffer of 8-byte values; \`a.sum()\` is a tight C loop the CPU can vectorise with SIMD instructions and prefetch from cache. That is where the typical 10 to 100x speed-up and 4x memory saving come from. The flip side: calling a Python function per element (\`np.vectorize\`, \`df.apply(f, axis=1)\`) brings the interpreter overhead back.

**Views vs copies.** Basic slicing (\`a[1:3]\`, \`reshape\`, transposition) returns a **view**: a new header (shape, strides) over the *same* buffer, so writing through it changes the original. Boolean and integer-array ("fancy") indexing returns a **copy**. pandas 3's Copy-on-Write hides this distinction for DataFrames: derived frames share memory lazily and copy only when one of them is modified, which is why chained assignment no longer has any effect.

**The GIL.** Most NumPy and pandas kernels release the GIL while they run, so threads can overlap heavy array work; Polars runs its own Rust thread pool for every query.

**Missing values.** \`NaN\` is an IEEE-754 float value, so an integer column with a missing value used to be upcast to \`float64\`. pandas' nullable dtypes (\`Int64\`, \`boolean\`, \`string\`) and Arrow-backed columns use a separate validity mask instead, keeping integers as integers.`,

  mistakes: [
    {
      title: "No timeout or no status check on HTTP calls",
      explanation: "Without `raise_for_status()`, a 500 error page or a 429 rate-limit response is parsed as data (or `.json()` fails with a confusing decode error). With `requests` and no timeout, one stalled server hangs the whole job forever. httpx has a default 5-second timeout, but set one deliberately for your workload.",
      wrong: { language: "python", code: `import requests
data = requests.get(url).json()   # waits forever; parses error bodies as data` },
      right: { language: "python", code: `import httpx
data = httpx.get(url, timeout=10.0).raise_for_status().json()` },
    },
    {
      title: "Looping over rows instead of vectorising",
      explanation: "`iterrows()` and `apply(axis=1)` call Python code once per row, so a million-row frame takes seconds or minutes. Express the computation as column operations; use `np.where` or `np.select` for conditional logic.",
      wrong: { language: "python", code: `for i, row in df.iterrows():
    df.loc[i, "total"] = row["qty"] * row["price"] if row["qty"] > 0 else 0` },
      right: { language: "python", code: `df["total"] = np.where(df["qty"] > 0, df["qty"] * df["price"], 0)` },
    },
    {
      title: "Chained assignment",
      explanation: "`df[mask][\"col\"] = value` assigns into a temporary object. In pandas 2 it emitted `SettingWithCopyWarning` and sometimes worked; with Copy-on-Write (default in pandas 3) it never modifies `df`. Use a single `.loc` call with a row mask and a column label.",
      wrong: { language: "python", code: `df[df["country"] == "NO"]["vat"] = 0.25   # df is unchanged` },
      right: { language: "python", code: `df.loc[df["country"] == "NO", "vat"] = 0.25` },
    },
    {
      title: "Using `and`/`or` with arrays and Series",
      explanation: "Python's `and` needs a single truth value, so `(s > 1) and (s < 5)` raises `ValueError: The truth value of a Series is ambiguous`. Use the element-wise operators `&`, `|`, `~` and wrap each comparison in parentheses (they bind tighter than comparisons).",
      wrong: { language: "python", code: `df[df["age"] > 18 and df["age"] < 65]` },
      right: { language: "python", code: `df[(df["age"] > 18) & (df["age"] < 65)]   # or df.query("18 < age < 65")` },
    },
  ],

  bestPractices: [
    "Use one `httpx.Client` per job (in a `with` block) with an explicit `httpx.Timeout`, call `raise_for_status()` on every response, and catch `httpx.HTTPError` at the boundary.",
    "Think in whole columns and arrays; if you write a Python `for` loop over rows, look for the vectorised equivalent first.",
    "Declare dtypes when loading (`dtype=`, `parse_dates=`, `usecols=`) and use `pd.to_numeric(..., errors=\"coerce\")` plus a count of resulting NaNs to surface dirty data.",
    "Check missing values (`isna().sum()`) after every load and join; pass `validate=` to `merge` so duplicate keys fail loudly.",
    "Store intermediate and final datasets as Parquet, not CSV: types, compression and fast columnar reads come for free.",
    "Explore in notebooks, but move logic into tested functions in `.py` modules; keep notebooks restartable (\"Restart and run all\" must work).",
  ],

  interview: [
    {
      question: "Why is NumPy so much faster than Python lists for numeric work?",
      answer: "Arrays store unboxed values of one dtype in a contiguous buffer, so operations run as compiled C loops (ufuncs) that avoid per-element type checks, pointer chasing and object allocation, and can use SIMD and CPU caches. Lists hold pointers to individual Python objects and every operation goes through the interpreter. The speed-up disappears if you call Python code per element.",
      level: "intermediate",
    },
    {
      question: "Explain broadcasting with an example.",
      answer: "When two arrays have different shapes, NumPy aligns their shapes from the right; each pair of dimensions must be equal or one of them must be 1 (missing dimensions count as 1). Size-1 dimensions are virtually stretched without copying. For example, `(1000, 3) - (3,)` subtracts a per-column mean from every row; `(3,) + (2,)` fails because 3 and 2 are incompatible.",
      level: "intermediate",
    },
    {
      question: "A left join between orders and customers suddenly doubled total revenue. What happened and how do you prevent it?",
      answer: "The right table gained duplicate keys (for example two rows for the same customer id), so each matching order was emitted once per duplicate. Prevent it with `merge(..., validate=\"many_to_one\")`, which raises `MergeError` on duplicates, deduplicate or aggregate the dimension table before joining, and assert row counts (`len(merged) == len(orders)`) in tests.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "numpy-stats",
      title: "Vectorised statistics without loops",
      difficulty: "medium",
      language: "python",
      prompt: "Given `readings = np.array([[20.0, 21.5, 19.0], [22.0, 25.0, 24.5], [18.0, 17.5, 19.5]])` (rows = sensors, columns = hours), compute without any Python loop: (1) the mean per sensor, (2) the max per hour, (3) the readings above 21 as a flat array, (4) a copy where values above 24 are clipped to 24, and (5) each sensor's readings minus that sensor's mean.",
      requirements: ["No `for`/`while` loops or comprehensions", "Use `axis=` for per-row and per-column reductions", "Use a boolean mask for (3) and `np.where` or `np.clip` for (4)", "Use `keepdims=True` or reshaping so (5) broadcasts per row"],
      input: "The `readings` array from the prompt",
      expectedOutput: `[20.16666667 23.83333333 18.33333333]
[22.  25.  24.5]
[21.5 22.  25.  24.5]
[[20.  21.5 19. ]
 [22.  24.  24. ]
 [18.  17.5 19.5]]`,
      hints: [
        "Per sensor means reducing across columns, which is `axis=1`.",
        "For (5), `readings.mean(axis=1)` has shape `(3,)`, which would broadcast across columns, not rows. `readings.mean(axis=1, keepdims=True)` has shape `(3, 1)`.",
      ],
      checklist: [
        "`readings.mean(axis=1)` prints `[20.16666667 23.83333333 18.33333333]`",
        "`readings.max(axis=0)` prints `[22.  25.  24.5]`",
        "`readings[readings > 21]` prints `[21.5 22.  25.  24.5]`",
        "The clipped copy has 24.0 where 25.0 and 24.5 were, and `readings` itself is unchanged",
        "Each row of the centred result sums to (approximately) 0",
      ],
      solution: `import numpy as np

readings = np.array([[20.0, 21.5, 19.0],
                     [22.0, 25.0, 24.5],
                     [18.0, 17.5, 19.5]])

per_sensor = readings.mean(axis=1)
per_hour_max = readings.max(axis=0)
above = readings[readings > 21]
clipped = np.clip(readings, None, 24)          # or np.where(readings > 24, 24, readings)
centred = readings - readings.mean(axis=1, keepdims=True)

print(per_sensor)      # [20.16666667 23.83333333 18.33333333]
print(per_hour_max)    # [22.  25.  24.5]
print(above)           # [21.5 22.  25.  24.5]
print(clipped)
# [[20.  21.5 19. ]
#  [22.  24.  24. ]
#  [18.  17.5 19.5]]
print(centred.sum(axis=1).round(10))   # [-0.  0.  0.]  (zero up to floating-point error)`,
      explanation: "Reductions take `axis` to choose which dimension collapses. Boolean indexing flattens matches in row-major order. `np.clip` and `np.where` return new arrays, leaving the input untouched. `keepdims=True` keeps the reduced axis as size 1, giving shape `(3, 1)`, which broadcasts across each row; without it the `(3,)` means would be subtracted per column, a silent bug that produces wrong numbers rather than an error.",
    },
    {
      kind: "self-check",
      id: "pandas-report",
      title: "Clean, join and summarise sales data",
      difficulty: "hard",
      language: "python",
      prompt: "Write `summarise(sales: pd.DataFrame, products: pd.DataFrame) -> pd.DataFrame`. `sales` has columns `sku`, `qty`, `unit_price` (strings from a CSV, some invalid like `\"n/a\"`); `products` has `sku`, `category`. Convert `qty` and `unit_price` to numbers (invalid becomes NaN), drop rows missing either, compute `revenue = qty * unit_price`, left-join categories (unknown SKUs get category `\"uncategorised\"`), and return one row per category with `revenue` (sum, rounded to 2 dp) and `units` (sum of qty), sorted by revenue descending, with a normal 0..n-1 index.",
      requirements: ["Use `pd.to_numeric(errors=\"coerce\")`", "Use `merge(..., how=\"left\", validate=\"many_to_one\")`", "Use named aggregation in `groupby().agg()`", "No row loops; input frames must not be modified"],
      input: `sales = pd.DataFrame({"sku": ["A", "B", "A", "C", "B"], "qty": ["2", "1", "n/a", "5", "3"], "unit_price": ["10.0", "4.5", "10.0", "1.2", "4.5"]})
products = pd.DataFrame({"sku": ["A", "B"], "category": ["tools", "garden"]})`,
      expectedOutput: `        category  revenue  units
0          tools     20.0    2.0
1         garden     18.0    4.0
2  uncategorised      6.0    5.0`,
      hints: [
        "Use `sales.assign(qty=pd.to_numeric(sales[\"qty\"], errors=\"coerce\"), ...)` so the original frame is untouched, then `.dropna(subset=[\"qty\", \"unit_price\"])`.",
        "After the merge, `fillna({\"category\": \"uncategorised\"})`; then `groupby(\"category\").agg(revenue=(\"revenue\", \"sum\"), units=(\"qty\", \"sum\"))`, `.round({\"revenue\": 2})`, `.sort_values(\"revenue\", ascending=False).reset_index()`.",
      ],
      checklist: [
        "With the sample input the result has exactly 3 rows in the order tools (20.0, 2.0), garden (18.0, 4.0), uncategorised (6.0, 5.0)",
        "The `n/a` row is excluded rather than counted as 0",
        "The index is 0, 1, 2 and `category` is a regular column",
        "Adding a duplicate `A` row to `products` makes the function raise `pandas.errors.MergeError`",
        "`sales` still contains string values after the call",
      ],
      solution: `import pandas as pd


def summarise(sales: pd.DataFrame, products: pd.DataFrame) -> pd.DataFrame:
    clean = (
        sales.assign(
            qty=pd.to_numeric(sales["qty"], errors="coerce"),
            unit_price=pd.to_numeric(sales["unit_price"], errors="coerce"),
        )
        .dropna(subset=["qty", "unit_price"])
        .assign(revenue=lambda d: d["qty"] * d["unit_price"])
    )
    joined = clean.merge(products, on="sku", how="left", validate="many_to_one")
    joined = joined.fillna({"category": "uncategorised"})
    return (
        joined.groupby("category")
        .agg(revenue=("revenue", "sum"), units=("qty", "sum"))
        .round({"revenue": 2})
        .sort_values("revenue", ascending=False)
        .reset_index()
    )


sales = pd.DataFrame({"sku": ["A", "B", "A", "C", "B"], "qty": ["2", "1", "n/a", "5", "3"],
                      "unit_price": ["10.0", "4.5", "10.0", "1.2", "4.5"]})
products = pd.DataFrame({"sku": ["A", "B"], "category": ["tools", "garden"]})
print(summarise(sales, products))
#         category  revenue  units
# 0          tools     20.0    2.0
# 1         garden     18.0    4.0
# 2  uncategorised      6.0    5.0`,
      explanation: "`assign` builds a new frame, so the caller's data is never mutated. Coercion turns `\"n/a\"` into NaN, and `dropna` removes the row explicitly instead of letting it vanish silently inside `sum`. `validate=\"many_to_one\"` guards against a product table with duplicate SKUs inflating revenue. Units are floats (`2.0`) because the column passed through NaN during coercion; cast with `.astype(int)` if you need integers. `reset_index()` turns the group key back into a column for clean output or a Parquet write.",
    },
  ],

  quiz: [
    {
      id: "q-np-print",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "python", code: `import numpy as np\nprint(np.array([1, 2, 3]) * 2)` },
      options: ["[1, 2, 3, 1, 2, 3]", "[2 4 6]", "[2, 4, 6]", "array([2, 4, 6])"],
      answer: 1,
      explanation: "Arrays multiply element-wise, and `print` shows arrays without commas. `array([2, 4, 6])` is the `repr` (shown in a REPL), and `[1, 2, 3, 1, 2, 3]` is what a *list* would give.",
      optionNotes: ["That is list repetition.", null, "Lists print with commas; arrays do not.", "That is `repr()`, shown when you evaluate the expression in a REPL."],
    },
    {
      id: "q-broadcast",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which shape pairs can be broadcast together? (Select all that apply)",
      options: ["(4, 3) and (3,)", "(4, 3) and (4,)", "(4, 3) and (4, 1)", "(5, 1, 3) and (2, 1)"],
      answers: [0, 2, 3],
      explanation: "Align from the right: (4,3)/(3,) matches 3=3; (4,3)/(4,1) has 3 vs 1 and 4=4; (5,1,3)/(2,1) gives 3 vs 1 and 1 vs 2, result (5,2,3). (4,3)/(4,) compares 3 with 4, which fails; use `(4, 1)` via `[:, None]` or `keepdims=True`.",
    },
    {
      id: "q-chained",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "With pandas 3 (Copy-on-Write), what does `df[df[\"qty\"] < 0][\"qty\"] = 0` do to `df`?",
      options: ["Sets negative quantities to 0", "Nothing; it modifies a temporary copy", "Raises KeyError", "Sets every quantity to 0"],
      answer: 1,
      explanation: "The first indexing creates a new object; assigning into it never propagates back under Copy-on-Write. Use `df.loc[df[\"qty\"] < 0, \"qty\"] = 0`.",
    },
    {
      id: "q-httpx-status",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`httpx.get(url)` raises an exception automatically when the server responds with 404.",
      answer: false,
      explanation: "A 404 is a valid HTTP response. httpx raises only for transport problems (timeouts, connection errors); call `response.raise_for_status()` to turn 4xx/5xx into `httpx.HTTPStatusError`.",
    },
    {
      id: "q-mean-nan",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "What is `pd.Series([10.0, None, 20.0]).mean()`? Give the number.",
      accepted: ["15.0", "15"],
      explanation: "pandas skips missing values by default (`skipna=True`), so the mean is (10 + 20) / 2 = 15.0. NumPy's `np.mean` on an array containing `nan` would return `nan` instead.",
    },
    {
      id: "q-polars-lazy",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need the average of one column for rows matching a filter in a 40 GB CSV on a laptop with 16 GB RAM. Which approach is most appropriate?",
      options: ["`pd.read_csv(path)` then filter", "`pl.scan_csv(path).filter(...).select(pl.col(\"x\").mean()).collect()` (lazy Polars)", "Read the file into a list of dicts", "Convert to JSON first"],
      answer: 1,
      explanation: "A lazy Polars query pushes the filter and column selection into the scan and can execute in streaming fashion, never materialising the whole file. Eager `read_csv` would try to load 40 GB into memory. (pandas with `chunksize=` and `usecols=` is a workable alternative.)",
    },
  ],

  recap: [
    "httpx: reuse a `Client`, set explicit timeouts, call `raise_for_status()`, catch `httpx.HTTPError` subclasses.",
    "NumPy arrays have one dtype and a shape; operations are vectorised C loops, reductions take `axis=`, and broadcasting aligns shapes from the right.",
    "Boolean masks select data; combine them with `&`, `|`, `~` and parentheses.",
    "pandas: `read_csv`/`read_parquet`, `loc`/`iloc`, `assign`, `groupby().agg()`, `merge(validate=...)`, explicit missing-value handling, `to_parquet`.",
    "pandas 3 defaults to Copy-on-Write: use one `.loc[...] = ...` instead of chained assignment.",
    "Polars offers a faster, lazy, multi-threaded alternative; notebooks are for exploration, tested modules for production.",
  ],

  flashcards: [
    { id: "fc-axis", kind: "concept", front: "In `m.sum(axis=0)` on a 2-D array, which dimension disappears?", back: "The rows (axis 0): you get one result per column." },
    { id: "fc-broadcast", kind: "definition", front: "Broadcasting rule", back: "Align shapes from the right; each dimension pair must be equal or contain a 1 (missing counts as 1). Size-1 dims are stretched without copying." },
    { id: "fc-raise", kind: "syntax", front: "httpx: fetch JSON and fail on 4xx/5xx in one line", back: "`client.get(path).raise_for_status().json()`" },
    { id: "fc-chained", kind: "mistake", front: "Why does `df[mask][\"col\"] = v` not work?", back: "It assigns into a temporary object (never propagated under Copy-on-Write). Use `df.loc[mask, \"col\"] = v`." },
    { id: "fc-validate", kind: "interview", front: "How do you stop a join from silently duplicating rows?", back: "`merge(..., validate=\"many_to_one\")` (raises on duplicate keys) and assert row counts." },
  ],

  references: [
    { label: "NumPy: the absolute basics for beginners", url: "https://numpy.org/doc/stable/user/absolute_beginners.html" },
    { label: "NumPy: broadcasting", url: "https://numpy.org/doc/stable/user/basics.broadcasting.html" },
    { label: "pandas: 10 minutes to pandas", url: "https://pandas.pydata.org/docs/user_guide/10min.html" },
    { label: "pandas: Copy-on-Write", url: "https://pandas.pydata.org/docs/user_guide/copy_on_write.html" },
    { label: "HTTPX documentation", url: "https://www.python-httpx.org/" },
    { label: "Polars user guide", url: "https://docs.pola.rs/" },
  ],
};

export default dataWranglingWithNumpyAndPandas;
