import type { Lesson } from "@/types/content";

const cpuMemoryAndData: Lesson = {
  slug: "cpu-memory-and-data",
  title: "CPU, Memory and How Data Is Represented",
  level: "beginner",
  minutes: 40,
  summary: "What a CPU actually does with your program, how memory is organised (registers, caches, RAM, stack and heap), and why everything, including numbers and text, is stored as bits.",
  objectives: [
    "Describe the fetch-decode-execute cycle and the role of registers and the program counter",
    "Explain the memory hierarchy and why cache-friendly access patterns are faster",
    "Distinguish stack memory from heap memory and relate them to JavaScript values",
    "Convert between binary, decimal and hexadecimal and explain why 0.1 + 0.2 !== 0.3",
  ],
  keyConcepts: ["CPU", "Instruction set", "Fetch-decode-execute", "Registers", "Cache hierarchy", "RAM", "Stack vs heap", "Binary and hexadecimal", "IEEE 754 floating point", "Character encoding (UTF-8)"],

  what: `A computer is, at its core, a machine that repeatedly **reads an instruction from memory and executes it**. The part that does this is the **CPU** (Central Processing Unit). Each instruction is tiny: add two numbers, copy a value from memory into the CPU, compare two values, jump to another instruction. Everything you build, from a web page to a database, is eventually turned into millions or billions of these instructions per second.

**Memory** holds both the instructions and the data they operate on. It is organised as a long row of numbered cells called **bytes** (8 bits each); the number of a cell is its **address**. Because memory only stores bits (0 or 1), every kind of data, whether numbers, text, images or your JavaScript objects, must be **encoded** as patterns of bits.`,

  why: `You can write useful programs without knowing any of this, but sooner or later the machine leaks through the abstraction:

- A payment total shows \`29.990000000000002\` because decimals are stored in binary floating point.
- An ID above 2^53 silently changes when parsed as a JavaScript number.
- Two loops that do "the same work" differ in speed by 10x because one walks memory in order and the other jumps around (cache misses).
- A server crashes with "JavaScript heap out of memory" or a "Maximum call stack size exceeded" error.

Understanding the CPU and memory model lets you **predict** these problems instead of debugging them in production, and it gives you a shared vocabulary for performance discussions with other engineers.`,

  how: `The CPU runs a loop called the **instruction cycle**:

1. **Fetch**: read the instruction at the address held in the **program counter** (PC) register.
2. **Decode**: work out which operation it is and which operands (registers or memory addresses) it uses.
3. **Execute**: perform the operation in the arithmetic logic unit (ALU) or load/store unit.
4. **Write back**: store the result in a register or memory, then advance the PC (or set it to a new address for a jump).

**Registers** are a few dozen tiny, extremely fast storage slots inside the CPU. RAM is far slower than the CPU, so modern CPUs keep recently used memory in **caches** (L1, L2, L3) and load memory in 64-byte **cache lines**. Reading data that is already in L1 takes about a nanosecond; going to RAM takes around 100 times longer.

Programs organise their memory into regions: the **code** segment, a **stack** for function calls (local variables, return addresses) and a **heap** for data whose size or lifetime is not known in advance. In JavaScript the engine manages this for you: primitives and references live in stack frames or registers, while objects, arrays and closures live on the garbage-collected heap.`,

  subtopics: [
    {
      title: "The CPU and the fetch-decode-execute cycle",
      body: `A CPU understands only its own **instruction set architecture** (ISA), such as **x86-64** (most desktops and servers) or **ARM64** (phones, Apple Silicon, AWS Graviton). Machine code compiled for one ISA does not run on another, which is why Docker images and native Node.js add-ons are built per architecture.

A **clock** drives the CPU: a 3 GHz CPU ticks three billion times per second. Modern cores are much smarter than the simple four-step loop suggests: they **pipeline** instructions (fetch the next one while executing the current one), execute several independent instructions in parallel (superscalar, out-of-order execution) and **predict branches** so they can keep working before an \`if\` is resolved. A badly predicted branch throws that speculative work away, which is one reason predictable code runs faster.

A machine with several **cores** has several independent instruction cycles running at once. That is the hardware foundation for parallelism, covered in the next lesson.`,
      code: {
        language: "text",
        code: `; A rough idea of what "total = price * qty + shipping" becomes (x86-64 style)
mov  eax, [price]      ; load price from memory into register eax
imul eax, [qty]        ; eax = eax * qty
add  eax, [shipping]   ; eax = eax + shipping
mov  [total], eax      ; store the result back to memory`,
      },
    },
    {
      title: "The memory hierarchy: registers, caches, RAM, disk",
      body: `Fast memory is expensive and small; cheap memory is large and slow. Computers stack them in a **hierarchy**:

| Level | Typical size | Approximate latency |
|---|---|---|
| Registers | a few hundred bytes | under 1 ns |
| L1 cache | 32 to 64 KB per core | about 1 ns |
| L2 cache | 0.5 to 2 MB per core | about 4 ns |
| L3 cache | 8 to 64 MB shared | about 10 to 20 ns |
| RAM | 8 to 512 GB | about 80 to 100 ns |
| NVMe SSD | terabytes | about 20 to 100 microseconds |
| Network round trip (same region) | n/a | about 0.5 ms |

Two principles make caches effective: **temporal locality** (data used recently will probably be used again) and **spatial locality** (data next to recently used data will probably be used soon). Iterating over an array in order is cache-friendly because neighbouring elements share cache lines; chasing pointers through a linked list scattered across the heap is not. The numbers also explain a key production rule: **one network or disk call costs as much as millions of CPU instructions**, so I/O, not computation, usually dominates request latency.`,
    },
    {
      title: "Stack and heap",
      body: `The **call stack** is a region where each function call gets a **stack frame** containing its parameters, local variables and the address to return to. Calling a function pushes a frame; returning pops it. This is fast (just moving a pointer) and automatic, but the stack is small (V8's default is about 1 MB), so unbounded recursion ends in \`RangeError: Maximum call stack size exceeded\`.

The **heap** is a large pool for data that must outlive a single call or whose size is dynamic. In JavaScript, objects, arrays, functions and closures are allocated on the heap, and a variable holding an object stores a **reference** (a pointer) to it. That is why assigning an object to another variable does not copy it. Heap memory is reclaimed by the **garbage collector** once nothing references it (covered in the compilation lesson).`,
      code: {
        language: "javascript",
        code: `function makeUser(name) {
  const age = 30;               // local: lives in makeUser's stack frame (or a register)
  const user = { name, age };   // the object lives on the heap; 'user' holds a reference
  return user;                  // the frame is popped, the heap object survives
}

const a = makeUser("Ada");
const b = a;                    // copies the reference, not the object
b.age = 31;
console.log(a.age);             // 31: both names point at the same heap object`,
      },
    },
    {
      title: "Bits, bytes, binary and hexadecimal",
      body: `A **bit** is 0 or 1; a **byte** is 8 bits and can represent 2^8 = 256 values (0 to 255). Integers are stored in **binary** (base 2): \`1101\` is 1·8 + 1·4 + 0·2 + 1·1 = 13. Negative integers use **two's complement**, which lets the same adder circuit handle subtraction.

**Hexadecimal** (base 16, digits 0 to 9 and a to f) is a compact way to write binary because one hex digit is exactly 4 bits: \`0xff\` is \`1111 1111\` = 255. You see hex in colours (\`#ff8800\`), memory addresses, hashes and UUIDs.

Text is stored as numbers too. **Unicode** assigns every character a code point (\`A\` is U+0041, \`€\` is U+20AC), and **UTF-8** encodes code points as 1 to 4 bytes. JavaScript strings are sequences of UTF-16 code units, so \`"€".length\` is 1 but its UTF-8 encoding takes 3 bytes, and emoji outside the Basic Multilingual Plane have \`length\` 2.`,
      code: {
        language: "javascript",
        code: `(13).toString(2);          // "1101"
parseInt("ff", 16);        // 255
0b1010 + 0x0f;             // 10 + 15 = 25
"A".codePointAt(0);        // 65
new TextEncoder().encode("€").length; // 3 bytes in UTF-8`,
      },
    },
    {
      title: "Floating point numbers and their limits",
      body: `JavaScript's \`number\` is a 64-bit **IEEE 754 double**: 1 sign bit, 11 exponent bits and 52 fraction bits. This represents a huge range of values, but most decimal fractions (0.1, 0.2, 0.3) have **no exact binary representation**, just like 1/3 has no exact decimal one. The nearest representable values are used, and small errors appear: \`0.1 + 0.2\` is \`0.30000000000000004\`.

Integers are exact only up to \`Number.MAX_SAFE_INTEGER\` (2^53 − 1 = 9007199254740991). Beyond that, consecutive integers can no longer all be represented, which corrupts large database IDs or Twitter-style snowflake IDs parsed from JSON. Use \`BigInt\` (\`123n\`) for arbitrary-precision integers, keep big IDs as **strings**, and represent money as **integer minor units** (cents) or with a decimal library.`,
    },
  ],

  syntax: {
    body: "JavaScript gives you direct tools for inspecting how values are represented:",
    code: {
      language: "javascript",
      code: `(255).toString(2);              // "11111111"  number -> binary string
(255).toString(16);             // "ff"        number -> hex string
parseInt("11111111", 2);        // 255         binary string -> number
0b1111, 0o17, 0xf;              // binary, octal and hex literals (all 15)
Number.MAX_SAFE_INTEGER;        // 9007199254740991
Number.EPSILON;                 // 2.220446049250313e-16
2n ** 64n;                      // BigInt: 18446744073709551616n
const bytes = new Uint8Array(new ArrayBuffer(4)); // raw bytes on the heap`,
    },
  },

  examples: [
    {
      id: "number-bases",
      title: "Reading numbers in binary and hexadecimal",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const n = 13;
console.log(n.toString(2));              // binary
console.log(parseInt("1101", 2));        // back to decimal
console.log((255).toString(16), 0xff);   // hex string and hex literal

// One byte holds 0..255; a colour channel is exactly one byte
const hex = "#ff8800";
const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
console.log({ r, g, b });

// Bitwise operators work on the binary representation (as 32-bit integers)
console.log(0b1100 & 0b1010, 0b1100 | 0b1010, 1 << 4);`,
      expectedOutput: `1101
13
ff 255
{ r: 255, g: 136, b: 0 }
8 14 16`,
      explanation: "`toString(2)` and `parseInt(s, 2)` convert between a number and its binary text. A CSS colour is three bytes written as six hex digits, so each pair parses to 0..255. `&` keeps bits set in both operands (`1000` = 8), `|` keeps bits set in either (`1110` = 14) and `1 << 4` shifts a 1 four places left (16).",
    },
    {
      id: "floating-point",
      title: "Floating point surprises and how to handle them",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `console.log(0.1 + 0.2);
console.log(0.1 + 0.2 === 0.3);

// Compare floats with a tolerance instead of ===
const nearlyEqual = (a, b) => Math.abs(a - b) < Number.EPSILON;
console.log(nearlyEqual(0.1 + 0.2, 0.3));

// Integers are only exact up to 2^53 - 1
console.log(Number.MAX_SAFE_INTEGER);
console.log(2 ** 53 + 1);              // cannot be represented, rounds to 2^53
console.log(JSON.parse('{"id": 9007199254740993}').id);

// BigInt for exact big integers; keep big IDs as strings in JSON
console.log(2n ** 53n + 1n);`,
      expectedOutput: `0.30000000000000004
false
true
9007199254740991
9007199254740992
9007199254740992
9007199254740993n`,
      explanation: "0.1 and 0.2 are stored as the nearest binary fractions, so their sum is slightly above 0.3. Above `MAX_SAFE_INTEGER` a double cannot represent every integer, so `2 ** 53 + 1` and a large JSON ID silently become `9007199254740992`. This is a real bug class: APIs such as Twitter's started returning IDs as strings for exactly this reason. BigInt values (suffix `n`) are exact at any size.",
    },
    {
      id: "toy-cpu",
      title: "A toy CPU: fetch, decode, execute",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Program: compute 5 + 4 + 3 + 2 + 1 with a loop
// Each instruction is [opcode, ...operands]. Memory holds the program.
const program = [
  ["LOAD", "A", 0],     // 0: A = 0 (accumulator)
  ["LOAD", "B", 5],     // 1: B = 5 (counter)
  ["ADD", "A", "B"],    // 2: A = A + B
  ["DEC", "B"],         // 3: B = B - 1
  ["JNZ", "B", 2],      // 4: if B !== 0 jump to address 2
  ["HALT"],             // 5: stop
];

function run(memory) {
  const reg = { A: 0, B: 0, PC: 0 };
  let cycles = 0;
  while (true) {
    const [op, x, y] = memory[reg.PC];   // FETCH the instruction at PC
    reg.PC += 1;                          // advance the program counter
    cycles += 1;
    switch (op) {                         // DECODE and EXECUTE
      case "LOAD": reg[x] = y; break;
      case "ADD":  reg[x] = reg[x] + reg[y]; break;
      case "DEC":  reg[x] -= 1; break;
      case "JNZ":  if (reg[x] !== 0) reg.PC = y; break;
      case "HALT": return { result: reg.A, cycles };
    }
  }
}

console.log(run(program));`,
      expectedOutput: `{ result: 15, cycles: 18 }`,
      explanation: "This is the instruction cycle in miniature. The program counter selects the next instruction, the `switch` decodes it, and the registers hold working values. A loop is just a conditional jump backwards: `JNZ` sets PC back to 2 until B reaches 0. Counting: 2 setup instructions, 5 iterations of 3 instructions (15) and 1 HALT = 18 cycles. Real CPUs do the same thing in hardware with binary opcodes, billions of times per second.",
    },
    {
      id: "bytes-and-endianness",
      title: "Raw bytes and byte order (endianness)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A 32-bit integer occupies 4 bytes. In which order are they stored?
const buffer = new ArrayBuffer(4);
const view = new DataView(buffer);

view.setUint32(0, 0x12345678);              // DataView defaults to big-endian
console.log(Array.from(new Uint8Array(buffer)).map((b) => b.toString(16)));

console.log(view.getUint32(0).toString(16));        // read big-endian
console.log(view.getUint32(0, true).toString(16));  // same bytes read little-endian

// UTF-8: ASCII is 1 byte, other characters take 2 to 4
console.log(Array.from(new TextEncoder().encode("A€")));`,
      expectedOutput: `[ '12', '34', '56', '78' ]
12345678
78563412
[ 65, 226, 130, 172 ]`,
      explanation: "Memory is just bytes; the meaning comes from how you read them. **Big-endian** stores the most significant byte first (used by network protocols), **little-endian** stores it last (x86-64 and ARM64 CPUs). Reading the same four bytes with the wrong byte order gives a completely different number, a classic bug when parsing binary file formats or network packets. `TextEncoder` shows UTF-8 in action: `A` is one byte (65) and `€` is three.",
    },
    {
      id: "money-in-cents",
      title: "Real world: storing money as integer cents",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const cart = [
  { name: "Notebook", price: 19.99, qty: 3 },
  { name: "Pen", price: 0.1, qty: 3 },
];

// Naive: floating point dollars
const naive = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
console.log(naive);

// Better: convert to integer cents once, at the boundary, and stay in integers
const toCents = (amount) => Math.round(amount * 100);
const totalCents = cart.reduce((sum, item) => sum + toCents(item.price) * item.qty, 0);
console.log(totalCents);

// Format only for display
const format = (cents) => (cents / 100).toFixed(2);
console.log(format(totalCents));`,
      expectedOutput: `60.269999999999996
6027
60.27`,
      explanation: "The naive total is `60.269999999999996` because `0.1 * 3` is `0.30000000000000004` and the sum of inexact doubles is rounded again. Such errors accumulate across thousands of line items, tax rounding and currency conversion, and an invoice that is off by a cent fails reconciliation. Payment providers such as Stripe take amounts as integers in the smallest currency unit for this reason. Converting once at the boundary and doing all arithmetic in integers keeps results exact.",
    },
  ],

  visualization: {
    id: "js-call-stack",
    caption: "Step through the calls and watch stack frames being pushed and popped. Each frame holds that call's local variables; objects created inside a call survive on the heap after the frame is gone if something still references them.",
  },

  internals: `### What happens when your JavaScript touches memory

- **Value representation in V8.** Small integers ("Smis", 31 bits on most 64-bit builds with pointer compression) are stored directly inside the tagged pointer, so \`let i = 5\` needs no heap allocation. Other numbers become heap-allocated \`HeapNumber\`s unless the optimizing compiler keeps them unboxed in registers.
- **Objects** are laid out using **hidden classes** (V8 calls them *Maps*): objects created with the same properties in the same order share a layout, so property access becomes "load the value at offset 16" rather than a dictionary lookup.
- **Arrays** of small integers or doubles are stored as packed, contiguous buffers (elements kinds \`PACKED_SMI_ELEMENTS\`, \`PACKED_DOUBLE_ELEMENTS\`), which is cache-friendly. Mixing types or creating holes degrades them to slower representations.
- **Caches and prefetching.** When you iterate an array sequentially, the hardware prefetcher detects the pattern and loads upcoming cache lines before you need them. Random access defeats it, which is why the same Big-O algorithm can be several times slower on scattered data.
- **Virtual memory.** Each process sees its own private address space; the operating system and the CPU's memory management unit (MMU) translate virtual addresses to physical RAM pages (usually 4 KB) and can swap pages to disk. That isolation is what stops one program from reading another program's memory.`,

  mistakes: [
    {
      title: "Comparing floating point results with ===",
      explanation: "Arithmetic on decimal fractions produces tiny rounding errors, so exact equality fails unpredictably. Compare with a tolerance, or avoid floats entirely for money.",
      wrong: { language: "javascript", code: `if (subtotal + tax === 10.3) applyDiscount();` },
      right: { language: "javascript", code: `const cents = subtotalCents + taxCents;\nif (cents === 1030) applyDiscount();\n// or, for genuine measurements:\nif (Math.abs(a - b) < 1e-9) { /* treat as equal */ }` },
    },
    {
      title: "Parsing large numeric IDs as numbers",
      explanation: "IDs above 2^53 - 1 lose precision when `JSON.parse` turns them into numbers, so you end up updating or deleting the wrong record. Keep large IDs as strings (or use BigInt).",
      wrong: { language: "javascript", code: `const { id } = JSON.parse('{"id": 1234567890123456789}');\nfetchOrder(id); // 1234567890123456800: a different order!` },
      right: { language: "javascript", code: `// API returns { "id": "1234567890123456789" }\nconst { id } = JSON.parse(body);\nfetchOrder(id); // string, exact` },
    },
    {
      title: "Assuming assignment copies objects",
      explanation: "Variables hold references to heap objects. Assigning or passing an object shares it, so mutations are visible everywhere. Copy explicitly when you need independence.",
      wrong: { language: "javascript", code: `const defaults = { retries: 3 };\nconst options = defaults;\noptions.retries = 10; // defaults.retries is now 10 too` },
      right: { language: "javascript", code: `const defaults = { retries: 3 };\nconst options = { ...defaults, retries: 10 }; // shallow copy\n// structuredClone(defaults) for a deep copy` },
    },
    {
      title: "Ignoring the cost of I/O compared to CPU work",
      explanation: "Developers often micro-optimise loops while making a database query per item. One network round trip costs as much as millions of instructions, so reducing I/O calls (batching, caching) almost always matters more.",
    },
  ],

  bestPractices: [
    "Represent money as integer minor units (cents) or with a decimal library; format only for display.",
    "Keep identifiers that can exceed 2^53 - 1 as strings across API boundaries; use BigInt when you must do arithmetic on them.",
    "Prefer contiguous arrays and sequential access for hot loops; they make good use of CPU caches.",
    "Measure before optimising: I/O and allocation usually dominate, not raw arithmetic.",
    "Use `Number.isSafeInteger` to validate integers coming from untrusted input.",
  ],

  interview: [
    {
      question: "Why does 0.1 + 0.2 not equal 0.3 in JavaScript?",
      answer: "JavaScript numbers are IEEE 754 64-bit doubles that store values as binary fractions. 0.1 and 0.2 have no finite binary representation, so the nearest representable values are used and their sum is `0.30000000000000004`. Compare with a tolerance, or use integers (cents) or a decimal type when exactness matters.",
      level: "beginner",
    },
    {
      question: "What is the difference between the stack and the heap?",
      answer: "The stack stores call frames (parameters, locals, return addresses) and is managed automatically in last-in-first-out order, which is very fast but small. The heap stores dynamically sized or long-lived data and is managed by explicit frees or a garbage collector. In JavaScript, objects, arrays and closures live on the heap and variables hold references to them; deep recursion overflows the stack, too much retained data exhausts the heap.",
      level: "beginner",
    },
    {
      question: "Why can iterating over an array be much faster than iterating over a linked list with the same number of elements?",
      answer: "Array elements are contiguous, so each 64-byte cache line brings several elements and the hardware prefetcher can predict the next ones (spatial locality). Linked list nodes are scattered across the heap, so each step may be a cache miss costing around 100 ns of RAM latency. Both are O(n), but constant factors differ dramatically.",
      level: "intermediate",
    },
    {
      question: "What is endianness and when does it matter?",
      answer: "The order in which the bytes of a multi-byte value are stored. Big-endian stores the most significant byte first (network byte order), little-endian stores the least significant first (x86-64, ARM64). It matters whenever you read or write binary data shared between systems: network protocols, file formats, `DataView` and `Buffer.readUInt32LE/BE`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "to-binary",
      title: "Format a byte as binary",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `toBinary(n, width)` that returns the binary representation of a non-negative integer `n`, padded with leading zeros to at least `width` digits (default 8). If `n` needs more digits than `width`, return all of them.",
      requirements: ["Default width is 8", "Pad with leading zeros", "Never truncate"],
      input: "toBinary(5)",
      expectedOutput: `"00000101"`,
      starter: `function toBinary(n, width = 8) {
  return String(n);
}
`,
      hints: [
        "Numbers have a `toString(radix)` method.",
        "Strings have `padStart(targetLength, padString)`, which never truncates.",
      ],
      tests: [
        { description: "five as a byte", call: "toBinary(5)", expected: "00000101" },
        { description: "255 as a byte", call: "toBinary(255)", expected: "11111111" },
        { description: "custom width", call: "toBinary(3, 4)", expected: "0011" },
        { description: "zero", call: "toBinary(0)", expected: "00000000" },
        { description: "wider than width", call: "toBinary(256)", expected: "100000000", hidden: true },
      ],
      solution: `function toBinary(n, width = 8) {
  return n.toString(2).padStart(width, "0");
}`,
      explanation: "`toString(2)` produces the base-2 digits and `padStart` adds leading zeros only when the string is shorter than `width`, so values needing more bits are returned in full.",
    },
    {
      kind: "code",
      id: "extend-toy-cpu",
      title: "Extend the toy CPU",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`run(program)\` for a tiny CPU with registers \`A\`, \`B\` and \`PC\` (all start at 0). It must support:

- \`["LOAD", reg, value]\`: set a register to a number
- \`["ADD", reg1, reg2]\`: reg1 = reg1 + reg2
- \`["MUL", reg1, reg2]\`: reg1 = reg1 * reg2
- \`["DEC", reg]\`: reg = reg - 1
- \`["JNZ", reg, address]\`: jump to \`address\` if reg is not 0
- \`["HALT"]\`: stop and return the value of register \`A\`

If more than 10,000 instructions execute, throw \`Error("Too many cycles")\` (a guard against infinite loops).`,
      requirements: ["Fetch the instruction at PC, then advance PC", "Support all six opcodes", "Return register A on HALT", "Throw after 10,000 cycles"],
      input: `run([["LOAD","A",1],["LOAD","B",5],["MUL","A","B"],["DEC","B"],["JNZ","B",2],["HALT"]])`,
      expectedOutput: "120",
      starter: `function run(program) {
  const reg = { A: 0, B: 0, PC: 0 };
  // fetch, decode and execute until HALT
  return reg.A;
}
`,
      hints: [
        "Use a `while (true)` loop that reads `program[reg.PC]` and increments `reg.PC` before executing.",
        "A `switch` on the opcode is the decode step; `HALT` returns `reg.A`.",
        "Keep a cycle counter and throw when it exceeds 10000.",
      ],
      tests: [
        { description: "factorial of 5", call: `run([["LOAD","A",1],["LOAD","B",5],["MUL","A","B"],["DEC","B"],["JNZ","B",2],["HALT"]])`, expected: 120 },
        { description: "simple add", call: `run([["LOAD","A",2],["LOAD","B",3],["ADD","A","B"],["HALT"]])`, expected: 5 },
        { description: "sum 1..10", call: `run([["LOAD","A",0],["LOAD","B",10],["ADD","A","B"],["DEC","B"],["JNZ","B",2],["HALT"]])`, expected: 55 },
        { description: "infinite loop is stopped", call: `(() => { try { run([["LOAD","B",1],["JNZ","B",0]]); return "no error"; } catch (e) { return e.message; } })()`, expected: "Too many cycles", hidden: true },
      ],
      solution: `function run(program) {
  const reg = { A: 0, B: 0, PC: 0 };
  let cycles = 0;
  while (true) {
    if (++cycles > 10000) throw new Error("Too many cycles");
    const [op, x, y] = program[reg.PC];
    reg.PC += 1;
    switch (op) {
      case "LOAD": reg[x] = y; break;
      case "ADD": reg[x] = reg[x] + reg[y]; break;
      case "MUL": reg[x] = reg[x] * reg[y]; break;
      case "DEC": reg[x] -= 1; break;
      case "JNZ": if (reg[x] !== 0) reg.PC = y; break;
      case "HALT": return reg.A;
      default: throw new Error("Unknown opcode: " + op);
    }
  }
}`,
      explanation: "The loop is the instruction cycle: fetch `program[PC]`, advance PC, decode with `switch`, execute. Loops are conditional jumps backwards. The cycle limit mirrors how real systems protect themselves from runaway code (watchdog timers, request timeouts, the sandbox timeout in this platform).",
    },
    {
      kind: "self-check",
      id: "latency-estimate",
      title: "Estimate where the time goes",
      difficulty: "medium",
      language: "text",
      prompt: `An API endpoint does the following for one request:

1. Parses a 2 KB JSON body (about 20,000 CPU instructions)
2. Makes 3 sequential queries to a database in the same region (about 0.5 ms network round trip each, plus 1 ms query time each)
3. Loops over 1,000 rows in memory to compute a total (about 50,000 instructions)
4. Writes one log line to local disk (about 50 microseconds)

Using the latency table from this lesson (assume about 1 ns per simple instruction), estimate each step and identify what to optimise first.`,
      requirements: ["Estimate each of the four steps in the same unit", "Name the dominant cost", "Propose one concrete optimisation"],
      hints: [
        "Convert everything to microseconds: 1,000 ns = 1 microsecond, 1 ms = 1,000 microseconds.",
        "Sequential round trips add up; independent queries could run in parallel or be combined.",
      ],
      checklist: [
        "Parsing is about 20 microseconds and the in-memory loop about 50 microseconds",
        "The database work is about 3 × 1.5 ms = 4.5 ms, far larger than everything else",
        "The log write (about 50 microseconds) is small compared to the queries",
        "The proposed optimisation reduces the number or the sequencing of database round trips (one joined query, batching, running independent queries concurrently, or caching)",
      ],
      solution: `Step 1, parse JSON:     20,000 instructions × ~1 ns  ≈ 20 µs
Step 2, three queries:  3 × (0.5 ms + 1 ms)          ≈ 4,500 µs (4.5 ms)
Step 3, loop 1,000 rows: 50,000 × ~1 ns              ≈ 50 µs
Step 4, log line:                                    ≈ 50 µs
Total                                                ≈ 4.6 ms

The database round trips are about 97% of the time. Optimise them first:
combine the three queries into one (a JOIN), run independent queries
concurrently with Promise.all, or cache data that rarely changes.
Micro-optimising the loop would save at most 50 µs.`,
      explanation: "Back-of-the-envelope latency estimates are a core engineering skill. They show that I/O, not computation, dominates typical web requests, so the biggest wins come from fewer or concurrent round trips.",
    },
  ],

  quiz: [
    {
      id: "q-pc",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which CPU register holds the address of the next instruction to execute?",
      options: ["The accumulator", "The program counter", "The stack pointer", "The cache line"],
      answer: 1,
      optionNotes: ["The accumulator holds intermediate arithmetic results.", null, "The stack pointer tracks the top of the call stack.", "A cache line is a 64-byte block of cached memory, not a register."],
      explanation: "The program counter (instruction pointer on x86) is read during fetch and then advanced, or overwritten by a jump.",
    },
    {
      id: "q-float-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `console.log(0.1 * 3 === 0.3, Math.round(0.1 * 3 * 100) === 30);` },
      options: ["true true", "false true", "false false", "true false"],
      answer: 1,
      explanation: "`0.1 * 3` is `0.30000000000000004`, so strict equality fails. Converting to integer hundredths and rounding gives exactly 30.",
    },
    {
      id: "q-hierarchy",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Order these from fastest to slowest access: RAM, L1 cache, network round trip, SSD read.",
      options: ["L1, RAM, SSD, network", "RAM, L1, SSD, network", "L1, SSD, RAM, network", "L1, RAM, network, SSD"],
      answer: 0,
      explanation: "About 1 ns for L1, about 100 ns for RAM, tens of microseconds for an NVMe read and around half a millisecond for a same-region network round trip.",
    },
    {
      id: "q-heap",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these JavaScript values are allocated on the heap? (Select all that apply)",
      options: ["An object literal `{ a: 1 }`", "An array `[1, 2, 3]`", "A closure returned from a function", "A small integer such as `42` stored in a local variable"],
      answers: [0, 1, 2],
      explanation: "Objects, arrays and functions (including closures) are heap-allocated. Small integers are stored inline as tagged values in V8 and do not need a heap allocation.",
    },
    {
      id: "q-hex",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What is the decimal value of the hexadecimal number `0x1f`?",
      accepted: ["31"],
      explanation: "1 × 16 + 15 = 31. Each hex digit is four bits, so `0x1f` is `0001 1111` in binary.",
    },
    {
      id: "q-safe-int",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "An order service receives `{\"orderId\": 9223372036854775807}` and looks up the wrong order. What is the root cause?",
      options: ["The JSON is invalid", "`JSON.parse` converts the ID to a double, which cannot represent it exactly", "The database uses a different encoding", "Strings and numbers compare differently with ==="],
      answer: 1,
      explanation: "The value exceeds `Number.MAX_SAFE_INTEGER`, so it is rounded to the nearest representable double. Send such IDs as strings or parse them as BigInt.",
    },
  ],

  recap: [
    "The CPU repeats fetch, decode, execute, write back; the program counter says which instruction is next.",
    "Memory is a hierarchy: registers and caches are tiny and fast, RAM is large and slower, disk and network are slower still by orders of magnitude.",
    "The stack holds call frames; the heap holds objects. JavaScript variables hold references to heap objects.",
    "Everything is bits: integers in binary (written in hex for convenience), text as Unicode code points encoded with UTF-8.",
    "JavaScript numbers are 64-bit doubles: decimal fractions are approximate and integers are exact only up to 2^53 - 1.",
  ],

  flashcards: [
    { id: "fc-cycle", kind: "concept", front: "The four steps of the instruction cycle", back: "Fetch (read the instruction at PC), decode, execute, write back (then advance or jump the PC)." },
    { id: "fc-locality", kind: "definition", front: "Spatial locality", back: "Data near recently accessed data is likely to be accessed soon, so caches load whole 64-byte lines. Sequential array access benefits from it." },
    { id: "fc-max-safe", kind: "definition", front: "`Number.MAX_SAFE_INTEGER`", back: "9007199254740991 (2^53 - 1): the largest integer such that it and every smaller integer are exactly representable as a double." },
    { id: "fc-stack-heap", kind: "interview", front: "Stack vs heap in one sentence each", back: "Stack: automatic, LIFO call frames for locals, fast but small. Heap: dynamically allocated, longer-lived data such as objects, reclaimed by the garbage collector." },
    { id: "fc-money", kind: "mistake", front: "Storing prices as floating point dollars", back: "Rounding errors accumulate. Store integer cents (or use a decimal library) and format only for display." },
  ],

  references: [
    { label: "MDN: Number (IEEE 754 doubles and MAX_SAFE_INTEGER)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number" },
    { label: "MDN: Memory management", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management" },
    { label: "MDN: DataView and endianness", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/DataView" },
    { label: "V8 blog: Elements kinds", url: "https://v8.dev/blog/elements-kinds" },
    { label: "What Every Programmer Should Know About Floating-Point Arithmetic", url: "https://floating-point-gui.de/" },
  ],
};

export default cpuMemoryAndData;
