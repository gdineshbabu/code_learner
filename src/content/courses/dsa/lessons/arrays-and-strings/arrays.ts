import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "arrays",
  title: "Arrays: Memory Layout, Operation Costs and In-Place Techniques",
  level: "beginner",
  minutes: 40,
  summary: "Understand how arrays are stored, what each operation costs, and how to transform arrays in place with read/write indices and matrix traversal.",
  objectives: [
    "Explain why indexing is O(1) and inserting at the front is O(n)",
    "Describe how V8 stores JavaScript arrays (elements kinds, holes)",
    "Use read/write pointers to modify arrays in place",
    "Traverse 2D matrices row by row, column by column and in a spiral",
  ],
  keyConcepts: ["Contiguous memory", "Random access", "Dynamic array", "Elements kinds", "In-place compaction", "Prefix/suffix products", "Matrix traversal"],

  what: `An **array** stores elements in a single block of **contiguous memory**, one slot after another. Because every slot has the same size, the address of element i is simply \`base + i × slotSize\`, so reading or writing any index takes constant time. This is called **random access**.

JavaScript's \`Array\` is a **dynamic array**: it grows automatically when you \`push\`, and it can hold values of any type. Under the hood, engines still try to store it as a compact, contiguous buffer, which is why arrays are the fastest general-purpose collection in JavaScript.`,

  why: `Arrays are the default data structure for ordered data: API responses, rows from a database, pixels, time series, the lines of a file. Almost every other structure (stacks, heaps, hash tables, adjacency lists, DP tables) is built on top of arrays.

Knowing their costs prevents common performance bugs: removing items from the front of a large array in a loop, splicing inside iterations, or creating "holey" arrays that make V8 fall back to slow dictionary storage. Many interview problems are really about manipulating an array **in place** in a single pass.`,

  how: `- **Read/write by index:** O(1), computed from the base address.
- **Append (\`push\`) / remove last (\`pop\`):** O(1) amortized, nothing else moves.
- **Insert/remove at the front or middle (\`unshift\`, \`shift\`, \`splice\`):** O(n), every element after the position must shift by one slot.
- **Search by value (\`indexOf\`, \`includes\`):** O(n), unless the array is sorted and you binary search.

Because elements are adjacent, iterating an array is also **cache friendly**: the CPU loads neighbouring slots into cache together, so a linear scan over an array is much faster than following pointers in a linked list, even though both are O(n).`,

  subtopics: [
    {
      title: "How V8 stores JavaScript arrays",
      body: `V8 tracks an **elements kind** for every array: \`PACKED_SMI_ELEMENTS\` (small integers), \`PACKED_DOUBLE_ELEMENTS\`, \`PACKED_ELEMENTS\` (any value), plus \`HOLEY_*\` variants when there are gaps. Transitions only go towards more general kinds: once an array holds a string, it never becomes an integer array again.

Writing far past the end (\`arr[1000000] = 1\` on an empty array) or \`delete arr[i]\` creates **holes** and may switch the array to **dictionary mode**, a hash table that is much slower to iterate. Prefer \`push\`, \`Array.from({ length: n }, …)\` or \`new Array(n).fill(0)\` to pre-size dense arrays.`,
    },
    {
      title: "Read/write pointers for in-place compaction",
      body: `Many "remove" or "filter" problems can be solved in place with two indices moving in the same direction. The **read** index visits every element; the **write** index marks where the next kept element goes. Everything before \`write\` is the result so far. This is O(n) time and O(1) space, versus O(n²) if you \`splice\` inside a loop.`,
      code: {
        language: "javascript",
        code: `function removeValue(nums, val) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== val) nums[write++] = nums[read];
  }
  nums.length = write; // truncate in place
  return nums;
}`,
      },
    },
    {
      title: "Prefix and suffix passes",
      body: `A powerful array idea is to make one pass left-to-right computing something about the **prefix** (everything before i) and one pass right-to-left for the **suffix** (everything after i). Combining them answers "everything except i" questions in O(n) without nested loops. The same idea leads to prefix sums (covered later in *Prefix Sums*).`,
    },
    {
      title: "2D arrays (matrices)",
      body: `JavaScript has no true 2D array; a matrix is an array of row arrays. Create it with \`Array.from({ length: rows }, () => new Array(cols).fill(0))\`: **not** \`new Array(rows).fill(new Array(cols))\`, which shares one row object across all rows.

Iterate row-major (\`for r … for c …\`) for cache-friendly access. Use direction vectors \`[[0,1],[1,0],[0,-1],[-1,0]]\` to move right, down, left and up, a pattern reused for grid graphs.`,
    },
  ],

  syntax: {
    body: "Core array operations and their costs.",
    code: {
      language: "javascript",
      code: `const a = [10, 20, 30];
a[1];              // O(1) read
a[1] = 25;         // O(1) write
a.push(40);        // O(1) amortized append
a.pop();           // O(1) remove last
a.unshift(5);      // O(n) insert at front
a.shift();         // O(n) remove first
a.splice(1, 1);    // O(n) remove at index 1
a.indexOf(30);     // O(n) linear search
a.slice(0, 2);     // O(k) copy of k elements

const grid = Array.from({ length: 3 }, () => new Array(4).fill(0)); // 3×4 matrix`,
    },
  },

  examples: [
    {
      id: "shared-row-bug",
      title: "The shared-row matrix bug",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const wrong = new Array(3).fill(new Array(3).fill(0));
wrong[0][0] = 1;
console.log(wrong);

const right = Array.from({ length: 3 }, () => new Array(3).fill(0));
right[0][0] = 1;
console.log(right);`,
      expectedOutput: `[ [ 1, 0, 0 ], [ 1, 0, 0 ], [ 1, 0, 0 ] ]
[ [ 1, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ]`,
      explanation: "`fill` puts the **same** row object into every slot, so writing to one row writes to all of them. `Array.from` calls the factory once per row, creating independent arrays.",
    },
    {
      id: "splice-vs-compact",
      title: "Removing items: splice in a loop vs compaction",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function removeEvensSplice(nums) {
  let moves = 0;
  for (let i = nums.length - 1; i >= 0; i--) {
    if (nums[i] % 2 === 0) {
      moves += nums.length - 1 - i; // elements shifted left by splice
      nums.splice(i, 1);
    }
  }
  return moves;
}

function removeEvensCompact(nums) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] % 2 !== 0) nums[write++] = nums[read];
  }
  nums.length = write;
  return write;
}

const a = Array.from({ length: 10000 }, (_, i) => i);
const b = Array.from({ length: 10000 }, (_, i) => i);
console.log("splice shifted", removeEvensSplice(a), "elements");
console.log("compaction kept", removeEvensCompact(b), "elements in one pass");
console.log(a.length === b.length, a[0], b[4999]);`,
      expectedOutput: `splice shifted 12502500 elements
compaction kept 5000 elements in one pass
true 1 9999`,
      explanation: "Each `splice` shifts every element after the removed index, so removing half the elements costs about n²/8 moves. Compaction writes each kept element once: O(n). Both produce the same array.",
    },
    {
      id: "rotate-matrix",
      title: "Rotating a matrix 90° clockwise in place",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function rotate(matrix) {
  const n = matrix.length;
  // 1. transpose: swap across the main diagonal
  for (let r = 0; r < n; r++) {
    for (let c = r + 1; c < n; c++) {
      [matrix[r][c], matrix[c][r]] = [matrix[c][r], matrix[r][c]];
    }
  }
  // 2. reverse each row
  for (const row of matrix) row.reverse();
  return matrix;
}

console.log(rotate([[1, 2, 3], [4, 5, 6], [7, 8, 9]]));`,
      expectedOutput: "[ [ 7, 4, 1 ], [ 8, 5, 2 ], [ 9, 6, 3 ] ]",
      explanation: "A clockwise rotation maps (r, c) to (c, n-1-r). Transposing maps (r, c) to (c, r) and reversing each row maps column r to n-1-r. Composing them gives the rotation in O(n²) time and O(1) extra space.",
    },
    {
      id: "pagination",
      title: "Real-world: chunking a list for batch API calls",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size)); // O(size) copy per chunk
  }
  return out;
}

const userIds = Array.from({ length: 7 }, (_, i) => 100 + i);
for (const batch of chunk(userIds, 3)) {
  console.log("POST /users/batch", batch);
}`,
      expectedOutput: `POST /users/batch [ 100, 101, 102 ]
POST /users/batch [ 103, 104, 105 ]
POST /users/batch [ 106 ]`,
      explanation: "APIs often cap batch sizes (e.g. 25 items per DynamoDB BatchWriteItem). Stepping the index by `size` and slicing gives O(n) total work, because every element is copied exactly once.",
    },
  ],

  internals: `### Contiguous storage and address arithmetic

For a typed buffer of 64-bit numbers, element i lives at \`base + 8i\`. The CPU computes that in one instruction, which is the real reason indexing is O(1). Modern CPUs also **prefetch** the next cache lines during sequential scans, making array iteration several times faster than pointer chasing.

### JavaScript arrays in V8

A JS array is an object with a \`length\` and an *elements backing store*. When all elements are small integers, they are stored unboxed as SMIs; doubles get an unboxed double store. Generic arrays store tagged pointers to heap values. Growth is geometric (about 1.5×), giving amortized O(1) \`push\`.

\`shift\` is O(n) in principle; V8 has a trick (*left-trimming*) that can move the start of the backing store instead of copying for some arrays, but you should not depend on it: it does not apply to every array, and \`unshift\` is always O(n).

### Typed arrays

\`Int32Array\`, \`Float64Array\` and friends are fixed-length views over an \`ArrayBuffer\`: true contiguous memory of a single numeric type. They are ideal for large numeric data (images, audio, DP tables) because they avoid boxing and use less memory.`,

  mistakes: [
    {
      title: "Using splice or shift inside a loop",
      explanation: "Each call shifts the tail of the array, making the loop O(n²). Use a write index (compaction), `filter`, or an index-based queue.",
      wrong: { language: "javascript", code: `for (let i = 0; i < arr.length; i++) {\n  if (arr[i] < 0) { arr.splice(i, 1); i--; } // O(n) per removal\n}` },
      right: { language: "javascript", code: `let w = 0;\nfor (const x of arr) if (x >= 0) arr[w++] = x;\narr.length = w; // O(n) total` },
    },
    {
      title: "Creating a matrix with fill(array)",
      explanation: "`new Array(n).fill([])` or `fill(new Array(m))` reuses one inner array for every row. Use `Array.from({ length: n }, () => …)` so each row is a distinct object.",
    },
    {
      title: "Modifying an array while iterating it with for...of",
      explanation: "Pushing to or removing from the array you are iterating changes which elements the iterator visits, causing skipped items or infinite loops. Iterate over a copy or build a new array.",
    },
  ],

  bestPractices: [
    "Append with `push` and remove from the end with `pop`; avoid `shift`/`unshift` on large arrays.",
    "Pre-size dense arrays with `Array.from` or `new Array(n).fill(0)` and avoid holes and `delete`.",
    "Keep arrays homogeneous (all numbers, or all objects of the same shape) in hot code paths.",
    "Use typed arrays for large numeric datasets.",
    "Prefer non-mutating `toSorted`, `toReversed`, `with` (ES2023) at API boundaries; use in-place versions inside algorithms.",
  ],

  interview: [
    {
      question: "Why is accessing arr[i] O(1) but inserting at index 0 O(n)?",
      answer: "Elements are contiguous, so the address of index i is computed directly from the base address. Inserting at the front requires every existing element to move one slot to the right to keep the block contiguous, which touches all n elements.",
      level: "beginner",
    },
    {
      question: "How would you remove all occurrences of a value from an array in place in O(n)?",
      answer: "Use two pointers moving forward: a read pointer that visits every element and a write pointer that marks the next free slot. Copy elements that are not the target to `arr[write++]`, then truncate the array to `write`. Each element is read and written at most once.",
      level: "intermediate",
    },
    {
      question: "What are holey arrays in V8 and why should you avoid them?",
      answer: "An array with missing indices (created via `new Array(n)` without filling, `delete`, or writing beyond the end) gets a HOLEY elements kind. Every read must then check for holes and possibly walk the prototype chain. Very sparse arrays may switch to dictionary mode, which is a hash table and much slower to iterate.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "arr-move-zeroes",
      title: "Move zeroes to the end",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`moveZeroes(nums)\` that moves all \`0\`s to the end of the array **in place**, keeping the relative order of the non-zero elements, and returns \`nums\`.

**Constraints**
- 0 ≤ nums.length ≤ 10⁵
- O(n) time, O(1) extra space; do not create a new array.

**Example:** \`moveZeroes([0, 1, 0, 3, 12])\` → \`[1, 3, 12, 0, 0]\`.`,
      requirements: ["Modify the input array and return it", "Keep the order of non-zero values", "O(n) time and O(1) extra space"],
      input: "moveZeroes([0, 1, 0, 3, 12])",
      expectedOutput: "[1, 3, 12, 0, 0]",
      starter: `function moveZeroes(nums) {
  return nums;
}
`,
      hints: [
        "Think of a write index that marks where the next non-zero value belongs.",
        "First pass: copy every non-zero to `nums[write++]`.",
        "Second step: fill positions `write..n-1` with zeroes. (Or swap `nums[read]` and `nums[write]` in a single pass.)",
      ],
      tests: [
        { description: "example", call: "moveZeroes([0, 1, 0, 3, 12])", expected: [1, 3, 12, 0, 0] },
        { description: "no zeroes", call: "moveZeroes([1, 2, 3])", expected: [1, 2, 3] },
        { description: "all zeroes", call: "moveZeroes([0, 0, 0])", expected: [0, 0, 0] },
        { description: "empty and single", call: "[moveZeroes([]), moveZeroes([0])]", expected: [[], [0]], hidden: true },
        { description: "negatives kept in order, same object returned", call: "(() => { const a = [-1, 0, 0, -2, 5, 0]; const r = moveZeroes(a); return [r === a, a]; })()", expected: [true, [-1, -2, 5, 0, 0, 0]], hidden: true },
      ],
      solution: `function moveZeroes(nums) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== 0) {
      // swap keeps zeroes flowing to the right
      const tmp = nums[write];
      nums[write] = nums[read];
      nums[read] = tmp;
      write++;
    }
  }
  return nums;
}`,
      explanation: "Invariant: everything before `write` is the non-zero prefix in original order, and everything between `write` and `read` is zero. Swapping a non-zero at `read` with the zero at `write` extends the prefix. **Time:** O(n), one pass. **Space:** O(1).",
    },
    {
      kind: "code",
      id: "arr-product-except-self",
      title: "Product of array except self",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`productExceptSelf(nums)\` that returns an array \`out\` where \`out[i]\` is the product of all elements of \`nums\` except \`nums[i]\`. **Do not use division** (it fails with zeros) and run in **O(n)** time.

**Constraints**
- 1 ≤ nums.length ≤ 10⁵
- -30 ≤ nums[i] ≤ 30; products fit in a safe integer.

**Example:** \`productExceptSelf([1, 2, 3, 4])\` → \`[24, 12, 8, 6]\`.`,
      requirements: ["No division operator", "O(n) time", "O(1) extra space besides the output array (stretch)"],
      input: "productExceptSelf([1, 2, 3, 4])",
      expectedOutput: "[24, 12, 8, 6]",
      starter: `function productExceptSelf(nums) {
  const out = [];
  return out;
}
`,
      hints: [
        "out[i] = (product of everything left of i) × (product of everything right of i).",
        "Left-to-right pass: store the running prefix product in `out[i]` before multiplying in `nums[i]`.",
        "Right-to-left pass: keep a running suffix product in a variable and multiply it into `out[i]`.",
      ],
      tests: [
        { description: "example", call: "productExceptSelf([1, 2, 3, 4])", expected: [24, 12, 8, 6] },
        { description: "contains one zero", call: "productExceptSelf([-1, 1, 0, -3, 3])", expected: [0, 0, 9, 0, 0] },
        { description: "two elements", call: "productExceptSelf([5, 7])", expected: [7, 5] },
        { description: "two zeros make everything zero", call: "productExceptSelf([0, 4, 0]).map((x) => x + 0)", expected: [0, 0, 0], hidden: true },
        { description: "single element", call: "productExceptSelf([9])", expected: [1], hidden: true },
        { description: "does not use division", call: "/\\//.test(productExceptSelf.toString().replace(/\\/\\/.*$/gm, '').replace(/\\/\\*[\\s\\S]*?\\*\\//g, ''))", expected: false, hidden: true },
      ],
      solution: `function productExceptSelf(nums) {
  const n = nums.length;
  const out = new Array(n);
  let prefix = 1;
  for (let i = 0; i < n; i++) {
    out[i] = prefix;      // product of nums[0..i-1]
    prefix *= nums[i];
  }
  let suffix = 1;
  for (let i = n - 1; i >= 0; i--) {
    out[i] *= suffix;     // times product of nums[i+1..n-1]
    suffix *= nums[i];
  }
  return out;
}`,
      explanation: "The product of all-but-i splits into a prefix part and a suffix part. The first pass writes prefix products into the output; the second multiplies in suffix products using one variable. `+ 0` in a test normalises `-0`. **Time:** O(n), two passes. **Space:** O(1) extra (the output array is required).",
    },
    {
      kind: "code",
      id: "arr-spiral-order",
      title: "Spiral matrix traversal",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`spiralOrder(matrix)\` that returns all elements of an m × n matrix in **clockwise spiral order**, starting at the top-left corner.

**Constraints**
- 0 ≤ m, n ≤ 100 (the matrix may be empty or have empty rows)
- Matrices may be non-square, including a single row or a single column.

**Example:** \`spiralOrder([[1,2,3],[4,5,6],[7,8,9]])\` → \`[1,2,3,6,9,8,7,4,5]\`.`,
      requirements: ["Visit every element exactly once", "Handle non-square, single-row and single-column matrices", "Handle empty input"],
      input: "spiralOrder([[1, 2, 3], [4, 5, 6], [7, 8, 9]])",
      expectedOutput: "[1, 2, 3, 6, 9, 8, 7, 4, 5]",
      starter: `function spiralOrder(matrix) {
  const result = [];
  return result;
}
`,
      hints: [
        "Keep four boundaries: `top`, `bottom`, `left`, `right`.",
        "Walk right along `top`, then down along `right`, then left along `bottom`, then up along `left`, shrinking each boundary after use.",
        "Before walking left and up, check `top <= bottom` and `left <= right` again, otherwise single rows/columns are visited twice.",
      ],
      tests: [
        { description: "3×3", call: "spiralOrder([[1, 2, 3], [4, 5, 6], [7, 8, 9]])", expected: [1, 2, 3, 6, 9, 8, 7, 4, 5] },
        { description: "3×4", call: "spiralOrder([[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]])", expected: [1, 2, 3, 4, 8, 12, 11, 10, 9, 5, 6, 7] },
        { description: "single row", call: "spiralOrder([[1, 2, 3]])", expected: [1, 2, 3] },
        { description: "single column", call: "spiralOrder([[1], [2], [3]])", expected: [1, 2, 3], hidden: true },
        { description: "empty matrix and empty row", call: "[spiralOrder([]), spiralOrder([[]])]", expected: [[], []], hidden: true },
        { description: "4×2", call: "spiralOrder([[1, 2], [3, 4], [5, 6], [7, 8]])", expected: [1, 2, 4, 6, 8, 7, 5, 3], hidden: true },
      ],
      solution: `function spiralOrder(matrix) {
  const result = [];
  if (matrix.length === 0 || matrix[0].length === 0) return result;
  let top = 0;
  let bottom = matrix.length - 1;
  let left = 0;
  let right = matrix[0].length - 1;

  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) result.push(matrix[top][c]);
    top++;
    for (let r = top; r <= bottom; r++) result.push(matrix[r][right]);
    right--;
    if (top <= bottom) {
      for (let c = right; c >= left; c--) result.push(matrix[bottom][c]);
      bottom--;
    }
    if (left <= right) {
      for (let r = bottom; r >= top; r--) result.push(matrix[r][left]);
      left++;
    }
  }
  return result;
}`,
      explanation: "Each lap peels the outer ring and shrinks the four boundaries. The two extra checks prevent re-visiting a row or column when the remaining region collapses to a single line. **Time:** O(m · n), each cell is pushed once. **Space:** O(1) besides the output.",
    },
  ],

  quiz: [
    {
      id: "arr-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which operation on a JavaScript array of length n is O(1)?",
      options: ["`arr.unshift(0)`", "`arr.pop()`", "`arr.indexOf(5)`", "`arr.splice(0, 1)`"],
      answer: 1,
      explanation: "`pop` removes the last element without moving anything else. The others shift or scan elements.",
    },
    {
      id: "arr-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const g = new Array(2).fill([]);\ng[0].push("x");\nconsole.log(g[1].length);` },
      options: ["0", "1", "2", "undefined"],
      answer: 1,
      explanation: "Both slots reference the same inner array, so pushing to `g[0]` also changes `g[1]`.",
    },
    {
      id: "arr-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Iterating an array and iterating a linked list are both O(n), and in practice they run at about the same speed.",
      answer: false,
      explanation: "Same complexity, very different constants: arrays are contiguous and cache-friendly, while list nodes are scattered across the heap and each step is a pointer dereference that may miss the cache.",
    },
    {
      id: "arr-q4",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This code should remove every negative number. Which input exposes the bug?",
      code: { language: "javascript", code: `for (let i = 0; i < arr.length; i++) {\n  if (arr[i] < 0) arr.splice(i, 1);\n}` },
      options: ["[1, 2, 3]", "[-1, 2]", "[-1, -2, 3]", "[]"],
      answer: 2,
      explanation: "After removing -1 at index 0, -2 shifts into index 0 but `i` advances to 1, so -2 is skipped. Iterate backwards, decrement `i` after splicing, or use compaction.",
    },
  ],

  recap: [
    "Arrays are contiguous: O(1) index access, O(1) amortized push/pop, O(n) front/middle insert and delete.",
    "V8 optimises dense, homogeneous arrays; holes and `delete` slow them down.",
    "Read/write pointer compaction removes elements in O(n) and O(1) space.",
    "Prefix and suffix passes answer 'everything except i' questions without nested loops.",
    "Create matrices with `Array.from` so rows are independent; use boundaries or direction vectors to traverse.",
  ],

  flashcards: [
    { id: "arr-fc1", kind: "concept", front: "Why is array indexing O(1)?", back: "Elements are contiguous and equally sized, so the address is `base + i × size`." },
    { id: "arr-fc2", kind: "syntax", front: "Create a 3×4 matrix of zeros correctly", back: "`Array.from({ length: 3 }, () => new Array(4).fill(0))`" },
    { id: "arr-fc3", kind: "mistake", front: "Why not `splice` inside a loop?", back: "Each splice shifts the tail: O(n) per removal, O(n²) overall, and indices shift under you." },
    { id: "arr-fc4", kind: "definition", front: "Elements kind (V8)", back: "V8's internal classification of an array's contents (SMI, DOUBLE, generic; PACKED or HOLEY) used to pick a fast representation." },
  ],

  references: [
    { label: "MDN: Array", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array" },
    { label: "V8 blog: Elements kinds in V8", url: "https://v8.dev/blog/elements-kinds" },
    { label: "MDN: Typed arrays", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Typed_arrays" },
  ],
};

export default lesson;
