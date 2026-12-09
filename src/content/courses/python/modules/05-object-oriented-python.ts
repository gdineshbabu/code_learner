import type { Lesson, Module } from "@/types/content";

const classesAndDunderMethods: Lesson = {
  slug: "classes-and-dunder-methods",
  title: "Classes, Dunder Methods, Properties and Inheritance",
  level: "intermediate",
  minutes: 45,
  summary: "Define classes with instance and class attributes, make them behave like built-ins through special (dunder) methods, encapsulate with properties, and use inheritance, super() and the MRO correctly.",
  objectives: [
    "Distinguish class attributes, instance attributes and methods, and explain `self`",
    "Implement `__repr__`, `__str__`, `__eq__`, `__hash__` and operator methods correctly",
    "Make objects work with `len`, indexing, `in` and iteration",
    "Use `@property`, `@classmethod` and `@staticmethod` appropriately",
    "Explain inheritance, `super()` and the method resolution order",
  ],
  keyConcepts: ["Class vs instance attributes", "self", "Bound methods", "Data model / dunder methods", "NotImplemented", "__eq__ and __hash__", "@property", "classmethod", "super() and MRO"],

  what: `A **class** is a blueprint for objects: it bundles data (**attributes**) with behaviour (**methods**). Calling the class (\`Dog("Rex")\`) creates an **instance** and runs \`__init__\` to initialise it.

Python's **data model** lets your classes integrate with the language through **special methods**, nicknamed *dunder* methods (double underscore). Implement \`__len__\` and \`len(obj)\` works; \`__add__\` and \`a + b\` works; \`__eq__\` and \`==\` works; \`__iter__\` and \`for\` works. **Properties** let attribute access run code (validation, computed values) without changing the public interface.`,

  why: `Classes model domain concepts (an \`Order\`, a \`Money\` amount, a \`Connection\`) and keep their invariants in one place. Implementing dunder methods makes them feel native: a \`Money\` type that supports \`+\`, comparison and a clear \`repr\` is far easier to use and debug than one with \`add_money()\` methods and \`<Money object at 0x10f3...>\` in logs.

Getting the details right matters in production: a class that defines \`__eq__\` but not \`__hash__\` can no longer be used in sets or as dict keys; a mutable class attribute is shared by all instances; a missing \`super().__init__()\` call leaves parents half-initialised.`,

  how: `**Attribute lookup** for \`obj.name\`: Python checks data descriptors on the class (like properties), then the instance's \`__dict__\`, then the class and its bases in **MRO** order (non-data descriptors such as plain functions). Assigning \`obj.name = v\` writes to the instance \`__dict__\` (unless a property/descriptor intercepts it).

**Methods** are plain functions stored on the class. Accessing \`rex.add_trick\` produces a **bound method** that remembers \`rex\`; calling it passes \`rex\` as the first argument, conventionally named \`self\`. So \`rex.add_trick("sit")\` is \`Dog.add_trick(rex, "sit")\`.

**Operators** dispatch to dunder methods on the *type*: \`a + b\` tries \`type(a).__add__(a, b)\`; if that returns \`NotImplemented\`, it tries \`type(b).__radd__(b, a)\`; if both decline, \`TypeError\`. \`a == b\` falls back to identity when both sides return \`NotImplemented\`.`,

  subtopics: [
    {
      title: "Class attributes, instance attributes and self",
      body: `Attributes assigned in \`__init__\` via \`self.x = ...\` belong to each **instance**. Names assigned in the class body are **class attributes**, shared by all instances; reading \`instance.attr\` falls back to them, but assigning \`instance.attr = ...\` creates an instance attribute that shadows the class one. Never use a mutable class attribute as per-instance storage.

Python has no \`private\` keyword. A single leading underscore (\`_balance\`) means "internal, do not touch"; a double leading underscore (\`__balance\`) triggers *name mangling* to \`_ClassName__balance\` to avoid accidental clashes in subclasses (not for security).`,
      code: {
        language: "python",
        code: `class Dog:
    species = "Canis familiaris"      # class attribute (shared)

    def __init__(self, name):
        self.name = name              # instance attributes
        self.tricks = []

rex = Dog("Rex")
print(rex.__dict__)                   # {'name': 'Rex', 'tricks': []}
rex.species = "wolf"                  # creates an instance attribute
print(rex.species, Dog.species)       # wolf Canis familiaris`,
      },
    },
    {
      title: "__repr__, __str__, __eq__ and __hash__",
      body: `- \`__repr__\`: unambiguous, for developers; ideally looks like the constructor call (\`Money(5, 'EUR')\`). Used by the REPL, containers and debuggers.
- \`__str__\`: friendly, for end users (\`5.00 EUR\`). Falls back to \`__repr__\`.
- \`__eq__\`: value equality. Return \`NotImplemented\` (not \`False\`) for unsupported types so Python can try the other operand.
- \`__hash__\`: **defining \`__eq__\` sets \`__hash__\` to \`None\`**, making instances unhashable. If the object is immutable, define \`__hash__\` from the same fields used by \`__eq__\`. Objects that compare equal must have equal hashes.`,
    },
    {
      title: "Container and operator protocols",
      body: `Implement only the protocols that make sense for your type:

| Protocol | Methods | Enables |
|---|---|---|
| Sized | \`__len__\` | \`len(x)\`, truthiness |
| Sequence | \`__getitem__\` (+ \`__len__\`) | \`x[i]\`, slicing, iteration, \`in\`, \`reversed\` |
| Container | \`__contains__\` | fast \`in\` |
| Iterable | \`__iter__\` | \`for\`, unpacking |
| Arithmetic | \`__add__\`, \`__mul__\`, \`__radd__\`, \`__rmul__\`... | \`+\`, \`*\` |
| Ordering | \`__lt__\`, \`__le__\`... (or \`functools.total_ordering\`) | \`<\`, \`sorted\` |
| Truth | \`__bool__\` | \`if x:\` |
| Context | \`__enter__\`, \`__exit__\` | \`with\` |`,
    },
    {
      title: "Properties, classmethods and staticmethods",
      body: `\`@property\` turns a method into a computed attribute; add \`@x.setter\` to validate assignments. Start with plain attributes and switch to a property later if you need logic: callers' code does not change.

\`@classmethod\` receives the class (\`cls\`) instead of an instance: ideal for **alternative constructors** (\`Person.from_string("Ada:1815")\`), and because it uses \`cls\`, subclasses get instances of the subclass. \`@staticmethod\` receives neither; it is a plain function namespaced in the class (often a module-level function is simpler).`,
      code: {
        language: "python",
        code: `class Temperature:
    def __init__(self, celsius):
        self.celsius = celsius          # goes through the setter

    @property
    def celsius(self):
        return self._celsius

    @celsius.setter
    def celsius(self, value):
        if value < -273.15:
            raise ValueError("below absolute zero")
        self._celsius = value

    @property
    def fahrenheit(self):               # read-only computed attribute
        return self._celsius * 9 / 5 + 32`,
      },
    },
    {
      title: "Inheritance, super() and the MRO",
      body: `A subclass inherits attributes and methods and can override them. \`super().method()\` calls the **next class in the MRO**, not necessarily the direct parent. The **Method Resolution Order** is computed with the C3 linearisation algorithm, which keeps each class before its parents and preserves the left-to-right order of bases; see it with \`Class.__mro__\`.

With multiple inheritance, every class in a cooperative hierarchy must call \`super()\` so each method runs once. Prefer composition (holding another object) over deep inheritance trees; use inheritance for genuine "is-a" relationships and small mixins.`,
      code: {
        language: "python",
        code: `class A:
    def hello(self): return "A"
class B(A):
    def hello(self): return "B>" + super().hello()
class C(A):
    def hello(self): return "C>" + super().hello()
class D(B, C):
    def hello(self): return "D>" + super().hello()

print(D().hello())                          # D>B>C>A
print([k.__name__ for k in D.__mro__])      # ['D', 'B', 'C', 'A', 'object']`,
      },
    },
  ],

  syntax: {
    body: "Anatomy of a class:",
    code: {
      language: "python",
      code: `class Account(Base):                 # inherits from Base
    """Docstring."""
    interest_rate = 0.02             # class attribute

    def __init__(self, owner: str, balance: int = 0) -> None:
        super().__init__()           # initialise the parent part
        self.owner = owner           # instance attribute
        self._balance = balance      # "internal" by convention

    def deposit(self, amount: int) -> None:   # instance method
        self._balance += amount

    @property
    def balance(self) -> int:        # read-only attribute
        return self._balance

    @classmethod
    def from_dict(cls, data: dict) -> "Account":   # alternative constructor
        return cls(data["owner"], data.get("balance", 0))

    @staticmethod
    def validate_owner(name: str) -> bool:
        return bool(name.strip())

    def __repr__(self) -> str:
        return f"Account({self.owner!r}, {self._balance})"`,
    },
  },

  examples: [
    {
      id: "class-basics",
      title: "Instances, bound methods and shared class attributes",
      level: "basic",
      language: "python",
      code: `class Dog:
    species = "Canis familiaris"

    def __init__(self, name):
        self.name = name
        self.tricks = []

    def add_trick(self, trick):
        self.tricks.append(trick)
        return self

rex = Dog("Rex")
fido = Dog("Fido")
rex.add_trick("sit").add_trick("roll")
print(rex.name, rex.tricks, fido.tricks)
print(Dog.add_trick(fido, "beg").tricks)
print(rex.species is fido.species)`,
      expectedOutput: `Rex ['sit', 'roll'] []
['beg']
True`,
      explanation: "Each instance gets its own `tricks` list because it is created in `__init__`. `rex.add_trick(...)` is the same as `Dog.add_trick(rex, ...)`; returning `self` enables chaining. The class attribute `species` is a single object shared by all instances.",
    },
    {
      id: "money-dunders",
      title: "A value type: Money with repr, equality, hashing and +",
      level: "intermediate",
      language: "python",
      code: `class Money:
    def __init__(self, amount, currency):
        self.amount = amount
        self.currency = currency

    def __repr__(self):
        return f"Money({self.amount!r}, {self.currency!r})"

    def __str__(self):
        return f"{self.amount:.2f} {self.currency}"

    def __eq__(self, other):
        if not isinstance(other, Money):
            return NotImplemented
        return (self.amount, self.currency) == (other.amount, other.currency)

    def __hash__(self):
        return hash((self.amount, self.currency))

    def __add__(self, other):
        if not isinstance(other, Money):
            return NotImplemented
        if other.currency != self.currency:
            raise ValueError("currency mismatch")
        return Money(self.amount + other.amount, self.currency)

a, b = Money(5, "EUR"), Money(7.5, "EUR")
print(a + b, repr(a + b), [a, b])
print(a == Money(5, "EUR"), a == 5, len({a, Money(5, "EUR")}))
try:
    a + 5
except TypeError as exc:
    print("TypeError:", exc)`,
      expectedOutput: `12.50 EUR Money(12.5, 'EUR') [Money(5, 'EUR'), Money(7.5, 'EUR')]
True False 1
TypeError: unsupported operand type(s) for +: 'Money' and 'int'`,
      explanation: "`print` uses `__str__`, while containers show each element's `__repr__`. `a == 5` returns False because `__eq__` returns `NotImplemented`, Python then tries `int.__eq__`, which also declines, and the fallback is identity comparison. Equal values hash equally, so the set keeps one element. `a + 5` raises a proper TypeError thanks to `NotImplemented`. (A real Money type would use Decimal and be immutable; see the dataclasses lesson.)",
    },
    {
      id: "sequence-protocol",
      title: "Making a class behave like a sequence",
      level: "intermediate",
      language: "python",
      code: `class Playlist:
    def __init__(self, songs):
        self._songs = list(songs)

    def __len__(self):
        return len(self._songs)

    def __getitem__(self, index):
        return self._songs[index]       # supports ints and slices

p = Playlist(["intro", "verse", "outro"])
print(len(p), p[0], p[-1], p[0:2])
print("verse" in p, list(p), list(reversed(p)))
print(bool(Playlist([])))`,
      expectedOutput: `3 intro outro ['intro', 'verse']
True ['intro', 'verse', 'outro'] ['outro', 'verse', 'intro']
False`,
      explanation: "With just `__len__` and `__getitem__`, Python can iterate (calling `__getitem__(0)`, `(1)`, … until IndexError), test membership, reverse and slice, and `bool()` uses `__len__`. Delegating to an internal list keeps the class small; implement `__iter__` and `__contains__` explicitly if you need faster or different behaviour.",
    },
    {
      id: "property-classmethod",
      title: "Properties and alternative constructors",
      level: "advanced",
      language: "python",
      code: `class Temperature:
    def __init__(self, celsius):
        self.celsius = celsius

    @property
    def celsius(self):
        return self._celsius

    @celsius.setter
    def celsius(self, value):
        if value < -273.15:
            raise ValueError("below absolute zero")
        self._celsius = value

    @property
    def fahrenheit(self):
        return self._celsius * 9 / 5 + 32

    @classmethod
    def from_fahrenheit(cls, f):
        return cls((f - 32) * 5 / 9)

t = Temperature(25)
print(t.celsius, t.fahrenheit)
t.celsius = 30
print(t.fahrenheit, Temperature.from_fahrenheit(212).celsius)
for action in (lambda: setattr(t, "fahrenheit", 100), lambda: Temperature(-300)):
    try:
        action()
    except (AttributeError, ValueError) as exc:
        print(type(exc).__name__, "-", exc)`,
      expectedOutput: `25 77.0
86.0 100.0
AttributeError - property 'fahrenheit' of 'Temperature' object has no setter
ValueError - below absolute zero`,
      explanation: "The setter runs for every assignment, including the one in `__init__`, so the invariant cannot be bypassed. `fahrenheit` has no setter, so assignment fails (the message shown is the 3.11+ wording). `from_fahrenheit` uses `cls`, so a subclass calling it gets a subclass instance.",
    },
    {
      id: "vector-real-world",
      title: "Real-world: a 2D vector for a game or plotting library",
      level: "real-world",
      language: "python",
      code: `import math

class Vector:
    __slots__ = ("x", "y")              # no per-instance __dict__: less memory

    def __init__(self, x: float, y: float):
        self.x, self.y = x, y

    def __repr__(self):
        return f"Vector({self.x}, {self.y})"

    def __eq__(self, other):
        return isinstance(other, Vector) and (self.x, self.y) == (other.x, other.y)

    __hash__ = None                     # mutable: explicitly unhashable

    def __add__(self, other):
        return Vector(self.x + other.x, self.y + other.y)

    def __mul__(self, k: float):
        return Vector(self.x * k, self.y * k)

    __rmul__ = __mul__                  # 2 * v works too

    def __abs__(self):
        return math.hypot(self.x, self.y)

    def __iter__(self):
        yield self.x
        yield self.y

v = Vector(3, 4)
print(v + Vector(1, 1), v * 2, 2 * v, abs(v))
x, y = v
print(x, y, tuple(v))`,
      expectedOutput: `Vector(4, 5) Vector(6, 8) Vector(6, 8) 5.0
3 4 (3, 4)`,
      explanation: "`2 * v` first tries `int.__mul__(2, v)`, which returns NotImplemented, then `Vector.__rmul__(v, 2)`. `__iter__` enables unpacking (`x, y = v`). `__slots__` removes the per-instance dict, saving memory when millions of vectors exist, and setting `__hash__ = None` documents that this mutable type must not be used as a dict key.",
    },
  ],

  internals: `### Instances and type objects

An instance stores a pointer to its class and (unless \`__slots__\` is used) a \`__dict__\`. Since 3.11–3.13, CPython stores instance attributes in compact, *inline values* arrays that share their key layout with other instances of the same class ("key-sharing dicts"), so a materialised \`__dict__\` is created only when needed. Consistent attribute sets assigned in \`__init__\` keep this optimisation effective.

### Descriptors

Functions, \`property\`, \`classmethod\` and \`staticmethod\` are all **descriptors**: objects with \`__get__\` (and optionally \`__set__\`). \`function.__get__(instance, cls)\` returns a bound method; \`property\` implements \`__get__\`/\`__set__\` and is a *data* descriptor, which is why it takes priority over the instance \`__dict__\`.

### Special method lookup

Implicit invocations (\`len(x)\`, \`x + y\`, \`with x\`) look the special method up on the **type**, bypassing the instance dict and \`__getattr__\`. Setting \`obj.__len__ = ...\` on an instance therefore has no effect on \`len(obj)\`. CPython caches these lookups in type "slots" (\`tp_as_sequence->sq_length\`, \`nb_add\`...), which makes operator dispatch fast.

### MRO

C3 linearisation computes \`__mro__\` once at class creation and raises \`TypeError: Cannot create a consistent method resolution order\` if the bases conflict. Zero-argument \`super()\` works through a hidden \`__class__\` cell the compiler creates for methods that use it.`,

  mistakes: [
    {
      title: "Defining __eq__ without __hash__",
      explanation: "Defining `__eq__` sets `__hash__` to None, so instances cannot go into sets or be dict keys (`TypeError: unhashable type`). Add `__hash__` for immutable value types (or use a frozen dataclass).",
      wrong: { language: "python", code: `class Tag:\n    def __init__(self, name): self.name = name\n    def __eq__(self, other): return isinstance(other, Tag) and self.name == other.name\n\n{Tag("py")}   # TypeError: unhashable type: 'Tag'` },
      right: { language: "python", code: `class Tag:\n    def __init__(self, name): self.name = name\n    def __eq__(self, other): return isinstance(other, Tag) and self.name == other.name\n    def __hash__(self): return hash(self.name)` },
    },
    {
      title: "Mutable class attribute used as instance state",
      explanation: "A list defined in the class body is shared by every instance.",
      wrong: { language: "python", code: `class Cart:\n    items = []                 # shared by ALL carts\n    def add(self, item):\n        self.items.append(item)` },
      right: { language: "python", code: `class Cart:\n    def __init__(self):\n        self.items = []        # one list per cart\n    def add(self, item):\n        self.items.append(item)` },
    },
    {
      title: "Returning False instead of NotImplemented",
      explanation: "Returning `False` from `__eq__`/`__add__` for unknown types prevents Python from trying the reflected operation on the other operand, breaking interoperability.",
      wrong: { language: "python", code: `def __add__(self, other):\n    if not isinstance(other, Money):\n        return False` },
      right: { language: "python", code: `def __add__(self, other):\n    if not isinstance(other, Money):\n        return NotImplemented` },
    },
    {
      title: "Forgetting super().__init__()",
      explanation: "If a subclass defines `__init__` and does not call the parent's, parent attributes are never set and later attribute access fails.",
      wrong: { language: "python", code: `class Employee(Person):\n    def __init__(self, name, company):\n        self.company = company        # self.name never set` },
      right: { language: "python", code: `class Employee(Person):\n    def __init__(self, name, company):\n        super().__init__(name)\n        self.company = company` },
    },
  ],

  bestPractices: [
    "Always implement a helpful `__repr__`; it pays off in every log line and debugging session.",
    "Return `NotImplemented` from binary dunder methods for unsupported operand types.",
    "Keep equality and hashing consistent; make value objects immutable (or use frozen dataclasses).",
    "Start with public attributes; introduce `@property` only when access needs logic.",
    "Prefer composition and small mixins over deep inheritance; call `super()` consistently in cooperative hierarchies.",
  ],

  interview: [
    {
      question: "What is the difference between `__repr__` and `__str__`?",
      answer: "`__repr__` is the unambiguous developer representation used by the REPL, containers and debuggers, ideally valid constructor syntax. `__str__` is the readable end-user form used by `print` and `str()`. If only `__repr__` is defined, `str()` falls back to it.",
      level: "beginner",
    },
    {
      question: "Why does defining `__eq__` make a class unhashable?",
      answer: "Python sets `__hash__ = None` when a class defines `__eq__` without `__hash__`, because the default identity-based hash would violate the rule that equal objects have equal hashes. You must define a hash from the same fields, which is only safe if those fields never change.",
      level: "intermediate",
    },
    {
      question: "What is the MRO and how does `super()` use it?",
      answer: "The Method Resolution Order is the linearised list of classes searched for attributes, computed with C3 linearisation (`Class.__mro__`). `super()` returns a proxy that looks up the next class *after the current one in the MRO of the instance's type*, enabling cooperative multiple inheritance where each method runs once.",
      level: "advanced",
    },
    {
      question: "When would you use a classmethod vs a staticmethod?",
      answer: "A classmethod receives the class and is used for alternative constructors or class-level operations; it respects subclassing. A staticmethod receives nothing implicit and is just a namespaced function, used for helpers logically tied to the class.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "fraction-class",
      title: "Implement a small Fraction value type",
      difficulty: "medium",
      language: "python",
      prompt: "Write a class `Frac(num, den)` that normalises itself (lowest terms via `math.gcd`, sign on the numerator, `den != 0`), and supports `repr`, `str` (`\"1/2\"`), `==`, hashing, `+`, `*`, `<` and `float()`. Mixed operations with `int` should work (`Frac(1, 2) + 1`).",
      requirements: ["Normalise in `__init__`", "Return `NotImplemented` for unsupported types", "Support `int` operands by converting them to `Frac(n, 1)`", "Implement `__float__` and `__radd__`"],
      input: "Frac(1, 2) + Frac(1, 3); Frac(2, -4); 1 + Frac(1, 2)",
      expectedOutput: "Frac(5, 6)  Frac(-1, 2)  Frac(3, 2)",
      hints: [
        "In `__init__`: `g = math.gcd(num, den)`; if `den < 0` flip both signs.",
        "Write a helper `_coerce(other)` returning a Frac or None.",
        "`a/b + c/d = (a*d + c*b) / (b*d)`; the constructor normalises the result.",
      ],
      checklist: [
        "`Frac(1, 2) + Frac(1, 3) == Frac(5, 6)` and `repr` shows `Frac(5, 6)`",
        "`Frac(2, -4)` has repr `Frac(-1, 2)` and str `-1/2`",
        "`1 + Frac(1, 2)` equals `Frac(3, 2)` and `Frac(1, 2) * 4 == Frac(2, 1)`",
        "`len({Frac(1, 2), Frac(2, 4)}) == 1`",
        "`Frac(1, 0)` raises `ZeroDivisionError`; `Frac(1, 2) + \"x\"` raises `TypeError`",
        "`sorted([Frac(2, 3), Frac(1, 2)])` gives `[Frac(1, 2), Frac(2, 3)]` and `float(Frac(1, 4)) == 0.25`",
      ],
      solution: `import math


class Frac:
    def __init__(self, num: int, den: int = 1):
        if den == 0:
            raise ZeroDivisionError("denominator must not be zero")
        if den < 0:
            num, den = -num, -den
        g = math.gcd(num, den)
        self.num, self.den = num // g, den // g

    @staticmethod
    def _coerce(other):
        if isinstance(other, Frac):
            return other
        if isinstance(other, int):
            return Frac(other, 1)
        return None

    def __repr__(self):
        return f"Frac({self.num}, {self.den})"

    def __str__(self):
        return f"{self.num}/{self.den}"

    def __eq__(self, other):
        o = self._coerce(other)
        if o is None:
            return NotImplemented
        return (self.num, self.den) == (o.num, o.den)

    def __hash__(self):
        return hash((self.num, self.den))

    def __add__(self, other):
        o = self._coerce(other)
        if o is None:
            return NotImplemented
        return Frac(self.num * o.den + o.num * self.den, self.den * o.den)

    __radd__ = __add__

    def __mul__(self, other):
        o = self._coerce(other)
        if o is None:
            return NotImplemented
        return Frac(self.num * o.num, self.den * o.den)

    __rmul__ = __mul__

    def __lt__(self, other):
        o = self._coerce(other)
        if o is None:
            return NotImplemented
        return self.num * o.den < o.num * self.den

    def __float__(self):
        return self.num / self.den


print(Frac(1, 2) + Frac(1, 3), repr(Frac(2, -4)), 1 + Frac(1, 2))   # 5/6 Frac(-1, 2) 3/2`,
      explanation: "Normalising in the constructor gives every equal fraction the same representation, so `__eq__` and `__hash__` can simply compare fields. Because `+` and `*` are commutative, `__radd__`/`__rmul__` can reuse the same functions. The standard library's `fractions.Fraction` is the production version of this class.",
    },
    {
      kind: "self-check",
      id: "bank-account",
      title: "Encapsulate invariants with properties and inheritance",
      difficulty: "medium",
      language: "python",
      prompt: "Write `Account(owner, balance=0)` with a read-only `balance` property, `deposit(amount)` and `withdraw(amount)` that reject non-positive amounts and overdrafts (`ValueError`), and a `history` list of `(kind, amount)` tuples. Then write `SavingsAccount(Account)` with an `interest_rate` and `add_interest()` that deposits `round(balance * rate, 2)`. Use `super()`.",
      requirements: ["`balance` cannot be assigned from outside", "History is per instance", "`SavingsAccount.__init__` calls `super().__init__`", "`__repr__` shows class name, owner and balance"],
      input: "s = SavingsAccount(\"ada\", 100, rate=0.05); s.withdraw(30); s.add_interest()",
      expectedOutput: "SavingsAccount('ada', 73.5)",
      hints: ["Store the balance in `self._balance` and expose it with `@property` (no setter).", "Use `type(self).__name__` in `__repr__` so subclasses show their own name."],
      checklist: [
        "Sample input results in `repr(s) == \"SavingsAccount('ada', 73.5)\"`",
        "`s.history == [('withdraw', 30), ('deposit', 3.5)]`",
        "`s.balance = 1000` raises `AttributeError`",
        "`s.withdraw(1000)` and `s.deposit(0)` raise `ValueError` and leave the balance unchanged",
        "Two accounts never share a history list",
      ],
      solution: `class Account:
    def __init__(self, owner: str, balance: float = 0):
        self.owner = owner
        self._balance = balance
        self.history: list[tuple[str, float]] = []

    @property
    def balance(self) -> float:
        return self._balance

    def deposit(self, amount: float) -> None:
        if amount <= 0:
            raise ValueError("deposit must be positive")
        self._balance += amount
        self.history.append(("deposit", amount))

    def withdraw(self, amount: float) -> None:
        if amount <= 0:
            raise ValueError("withdrawal must be positive")
        if amount > self._balance:
            raise ValueError("insufficient funds")
        self._balance -= amount
        self.history.append(("withdraw", amount))

    def __repr__(self) -> str:
        return f"{type(self).__name__}({self.owner!r}, {self._balance})"


class SavingsAccount(Account):
    def __init__(self, owner: str, balance: float = 0, *, rate: float):
        super().__init__(owner, balance)
        self.interest_rate = rate

    def add_interest(self) -> None:
        self.deposit(round(self._balance * self.interest_rate, 2))


s = SavingsAccount("ada", 100, rate=0.05)
s.withdraw(30)
s.add_interest()
print(s, s.history)   # SavingsAccount('ada', 73.5) [('withdraw', 30), ('deposit', 3.5)]`,
      explanation: "Validation lives in the only methods that change the balance, so the invariant (never negative) holds. The subclass reuses `deposit` rather than touching `_balance` directly, so interest is validated and recorded too. A real banking system would use `Decimal` and integer cents.",
    },
  ],

  quiz: [
    {
      id: "q-self",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`acct.deposit(50)` is equivalent to:",
      options: ["`deposit(acct, 50)`", "`Account.deposit(acct, 50)`", "`Account.deposit(50)`", "`acct.__dict__['deposit'](50)`"],
      answer: 1,
      explanation: "Method access on an instance creates a bound method that passes the instance as the first argument to the function defined on the class.",
    },
    {
      id: "q-hash-none",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A class that defines `__eq__` but not `__hash__` can still be used as a dictionary key.",
      answer: false,
      explanation: "Defining `__eq__` sets `__hash__` to None, so instances are unhashable.",
    },
    {
      id: "q-class-attr",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `class C:\n    items = []\n    def add(self, x):\n        self.items.append(x)\n\na, b = C(), C()\na.add(1)\nprint(b.items)` },
      options: ["[]", "[1]", "AttributeError", "None"],
      answer: 1,
      explanation: "`items` is a class attribute: one list shared by all instances. `self.items.append` mutates it.",
    },
    {
      id: "q-radd",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "For `3 + obj` to work when `int.__add__` returns NotImplemented, which method must `obj`'s class define?",
      accepted: ["__radd__"],
      explanation: "Python falls back to the reflected method on the right operand: `type(obj).__radd__(obj, 3)`.",
    },
    {
      id: "q-mro",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "Given `class B(A)`, `class C(A)`, `class D(C, B)`, what is `[k.__name__ for k in D.__mro__]`?",
      options: ["['D', 'B', 'C', 'A', 'object']", "['D', 'C', 'B', 'A', 'object']", "['D', 'C', 'A', 'B', 'object']", "['D', 'A', 'B', 'C', 'object']"],
      answer: 1,
      explanation: "C3 keeps the order of the bases (C before B) and places the shared parent A after both children.",
    },
  ],

  recap: [
    "Instance attributes live in `self`; class attributes are shared; methods become bound methods on access.",
    "Dunder methods plug classes into syntax: `__repr__`, `__eq__`, `__hash__`, `__len__`, `__getitem__`, `__iter__`, `__add__`...",
    "Return `NotImplemented` for unsupported operands; keep `__eq__` and `__hash__` consistent.",
    "`@property` adds logic to attribute access; `@classmethod` builds alternative constructors.",
    "`super()` follows the MRO (C3 linearisation); prefer composition over deep inheritance.",
  ],

  flashcards: [
    { id: "fc-repr", kind: "definition", front: "`__repr__` vs `__str__`", back: "repr: unambiguous for developers (containers, REPL). str: readable for users (print)." },
    { id: "fc-notimpl", kind: "concept", front: "What should `__add__` return for an unsupported type?", back: "`NotImplemented`, so Python can try the other operand's `__radd__`." },
    { id: "fc-eqhash", kind: "mistake", front: "Symptom of `__eq__` without `__hash__`", back: "`TypeError: unhashable type` when used in a set or as a dict key." },
    { id: "fc-classmethod", kind: "syntax", front: "Alternative constructor pattern", back: "`@classmethod def from_x(cls, data): return cls(...)`" },
    { id: "fc-mro", kind: "interview", front: "How do you see a class's MRO?", back: "`Class.__mro__` or `Class.mro()`." },
  ],

  references: [
    { label: "Python tutorial: Classes", url: "https://docs.python.org/3/tutorial/classes.html" },
    { label: "Python docs: Data model (special method names)", url: "https://docs.python.org/3/reference/datamodel.html#special-method-names" },
    { label: "Python docs: Descriptor HowTo Guide", url: "https://docs.python.org/3/howto/descriptor.html" },
    { label: "Python docs: The Python 2.3 Method Resolution Order", url: "https://docs.python.org/3/howto/mro.html" },
  ],
};

const dataclassesAbcsAndProtocols: Lesson = {
  slug: "dataclasses-abcs-and-protocols",
  title: "Dataclasses, Enums, ABCs and Protocols",
  level: "intermediate",
  minutes: 40,
  summary: "Generate boilerplate-free data classes, model fixed choices with Enum, define interfaces nominally with abstract base classes or structurally with Protocols, and favour composition over inheritance.",
  objectives: [
    "Define dataclasses with defaults, `default_factory`, `__post_init__`, `frozen`, `order` and `slots`",
    "Model fixed sets of values with `Enum`",
    "Define abstract interfaces with `abc.ABC` and `@abstractmethod`",
    "Use `typing.Protocol` for structural (duck) typing checked by type checkers",
    "Choose composition over inheritance when modelling behaviour",
  ],
  keyConcepts: ["@dataclass", "field(default_factory)", "__post_init__", "frozen", "slots", "Enum", "ABC / abstractmethod", "Protocol", "Structural typing", "Composition"],

  what: `- **Dataclasses** (\`@dataclass\`, Python 3.7+) generate \`__init__\`, \`__repr__\` and \`__eq__\` (and optionally ordering, hashing, \`__slots__\`) from annotated class attributes. They are the standard way to define record-like classes.
- **Enums** define a fixed set of named constants (\`Status.PAID\`) that are singletons with a \`name\` and a \`value\`.
- **Abstract base classes** (ABCs) define an interface by inheritance: a class with \`@abstractmethod\`s cannot be instantiated until a subclass implements them all. This is *nominal* typing: you must inherit.
- **Protocols** (\`typing.Protocol\`, 3.8+) define an interface by *shape*: any class with matching methods satisfies it, without inheriting. This is *structural* typing, Python's duck typing made checkable by mypy/pyright.`,

  why: `Hand-written \`__init__\`/\`__repr__\`/\`__eq__\` methods are repetitive and drift out of sync when fields change; dataclasses remove that whole class of bugs. Enums replace magic strings (\`"paid"\` typed as \`"payed"\` in one place) with names the type checker and IDE verify.

ABCs and Protocols let you write code against an **interface** rather than a concrete class: a \`ReportService\` that needs "something with \`send(to, message)\`" can be given an email sender in production and a fake in tests. That is the foundation of testable, loosely coupled designs (see dependency injection in the Software Engineering course).`,

  how: `**\`@dataclass\`** is a class decorator that runs once at class creation. It reads \`__annotations__\` in order, builds source code for \`__init__\`, \`__repr__\`, \`__eq__\` (and others depending on options), compiles it with \`exec\`, and attaches the methods. Fields without defaults must come before fields with defaults. Mutable defaults (\`list\`, \`dict\`, \`set\`, any unhashable value) are rejected: use \`field(default_factory=list)\`. With \`frozen=True\`, \`__setattr__\` raises \`FrozenInstanceError\` and a \`__hash__\` is generated.

**ABCs** use the \`ABCMeta\` metaclass, which records abstract methods in \`__abstractmethods__\`; \`object.__new__\` refuses to instantiate a class whose set is non-empty.

**Protocols** are primarily for static type checkers: they compare the members of a class against the protocol's members. Adding \`@runtime_checkable\` allows \`isinstance()\` checks, which only verify that the methods *exist*, not their signatures.`,

  subtopics: [
    {
      title: "Dataclass essentials",
      body: `Options worth knowing: \`frozen=True\` (immutable, hashable), \`order=True\` (generates \`<\`, \`<=\`... comparing fields as a tuple in definition order), \`slots=True\` (3.10+, generates \`__slots__\` for memory and speed), \`kw_only=True\` (3.10+, all fields keyword-only). Per-field options via \`field()\`: \`default_factory\`, \`repr=False\` (hide secrets in logs), \`compare=False\`, \`init=False\`.

Helpers: \`dataclasses.asdict\` (recursive conversion to dicts, e.g. for JSON), \`replace(obj, **changes)\` (copy with changes, ideal for frozen objects), \`fields(cls)\`. Use \`__post_init__\` for validation or derived fields.`,
      code: {
        language: "python",
        code: `from dataclasses import dataclass, field

@dataclass
class Item:
    name: str
    price: float
    qty: int = 1
    tags: list[str] = field(default_factory=list)

print(Item("pen", 1.5, 4))
# Item(name='pen', price=1.5, qty=4, tags=[])`,
      },
    },
    {
      title: "Enums",
      body: `\`class Status(Enum): PAID = "paid"\` creates singletons: \`Status.PAID is Status("paid")\`. Look up by value with \`Status("paid")\` (raises \`ValueError\` for unknown values: a free validation step at your boundaries) and by name with \`Status["PAID"]\`. Iterate with \`for s in Status\`.

\`StrEnum\` (3.11+) and \`IntEnum\` members are also real \`str\`/\`int\` values, convenient for JSON and databases. \`auto()\` generates values, and \`Flag\` supports bitwise combinations of options. Enums pair naturally with \`match\`: \`case Status.PAID:\`.`,
    },
    {
      title: "Abstract base classes",
      body: `Inherit from \`abc.ABC\` and decorate required methods with \`@abstractmethod\`. Instantiating the ABC, or a subclass that forgot a method, raises \`TypeError\` **at construction time**, not when the missing method is later called. ABCs can also provide concrete *template methods* built on the abstract ones.

\`collections.abc\` ships ABCs for the built-in protocols (\`Iterable\`, \`Sequence\`, \`Mapping\`, \`MutableMapping\`...). Inheriting from \`collections.abc.Mapping\` and implementing \`__getitem__\`, \`__iter__\` and \`__len__\` gives you \`keys\`, \`items\`, \`get\`, \`__contains__\` and \`__eq__\` for free.`,
    },
    {
      title: "Protocols: structural typing",
      body: `A \`Protocol\` describes the methods/attributes a value must have. Classes satisfy it implicitly, which works even for third-party classes you cannot modify. Type checkers (mypy, pyright) report an error when you pass an object lacking a required member. Prefer Protocols for **consumer-defined** interfaces ("what does *this function* need?") and ABCs when you want to share implementation or enforce registration through inheritance.`,
      code: {
        language: "python",
        code: `from typing import Protocol

class SupportsClose(Protocol):
    def close(self) -> None: ...

def close_all(things: list[SupportsClose]) -> None:
    for thing in things:
        thing.close()     # files, sockets, DB connections: no common base class needed`,
      },
    },
    {
      title: "Composition over inheritance",
      body: `Inheritance couples a subclass to every detail of its parent; changes ripple downward and deep hierarchies become rigid. **Composition** means an object *has* collaborators and delegates to them: a \`ReportService\` holds a \`Notifier\` rather than *being* one. Combined with Protocols, composition lets you swap behaviour at runtime and in tests. Use inheritance for true "is-a" relationships and framework extension points.`,
    },
  ],

  syntax: {
    body: "The building blocks side by side:",
    code: {
      language: "python",
      code: `from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import Enum
from typing import Protocol

@dataclass(frozen=True, slots=True, order=True)
class Version:
    major: int
    minor: int = 0

class Status(Enum):
    PENDING = "pending"
    PAID = "paid"

class Repository(ABC):
    @abstractmethod
    def get(self, key: str) -> dict: ...

class Clock(Protocol):
    def now(self) -> float: ...`,
    },
  },

  examples: [
    {
      id: "dataclass-basics",
      title: "A dataclass with defaults, asdict and validation",
      level: "basic",
      language: "python",
      code: `from dataclasses import asdict, dataclass, field

@dataclass
class Item:
    name: str
    price: float
    qty: int = 1
    tags: list[str] = field(default_factory=list)

    def __post_init__(self):
        if self.price < 0:
            raise ValueError(f"negative price for {self.name!r}")

    @property
    def total(self) -> float:
        return self.price * self.qty

pen = Item("pen", 1.5, 4)
print(pen, pen.total)
print(pen == Item("pen", 1.5, 4), asdict(pen))
try:
    Item("ghost", -1)
except ValueError as exc:
    print("ValueError:", exc)`,
      expectedOutput: `Item(name='pen', price=1.5, qty=4, tags=[]) 6.0
True {'name': 'pen', 'price': 1.5, 'qty': 4, 'tags': []}
ValueError: negative price for 'ghost'`,
      explanation: "The generated `__init__`, `__repr__` and `__eq__` come from the annotations. `default_factory=list` creates a new list per instance. `__post_init__` runs right after the generated `__init__`, the natural place for validation. `asdict` is handy for JSON serialisation.",
    },
    {
      id: "frozen-order",
      title: "Frozen, ordered dataclasses as value objects",
      level: "intermediate",
      language: "python",
      code: `from dataclasses import FrozenInstanceError, dataclass, replace

@dataclass(frozen=True, order=True)
class Version:
    major: int
    minor: int
    patch: int = 0

    @classmethod
    def parse(cls, text: str) -> "Version":
        return cls(*map(int, text.split(".")))

versions = sorted([Version.parse("1.10.0"), Version.parse("1.2.3"), Version(1, 2)])
print(versions)
print(versions[-1] > versions[0], len({Version(1, 2), Version(1, 2, 0)}))
v = Version(1, 2)
try:
    v.major = 2
except FrozenInstanceError as exc:
    print("FrozenInstanceError:", exc)
print(replace(v, minor=3))`,
      expectedOutput: `[Version(major=1, minor=2, patch=0), Version(major=1, minor=2, patch=3), Version(major=1, minor=10, patch=0)]
True 1
FrozenInstanceError: cannot assign to field 'major'
Version(major=1, minor=3, patch=0)`,
      explanation: "`order=True` compares fields as tuples, so 1.10.0 correctly sorts after 1.2.3 (string sorting would get this wrong). `frozen=True` makes instances immutable and hashable, so equal versions collapse in a set. `replace` creates a modified copy, the idiomatic way to 'change' immutable objects.",
    },
    {
      id: "enum-example",
      title: "Enums as validated, named constants",
      level: "basic",
      language: "python",
      code: `from enum import Enum

class Status(Enum):
    PENDING = "pending"
    PAID = "paid"
    SHIPPED = "shipped"

print(Status("paid"), Status.PAID.value, Status.PAID.name)
print(Status.PAID is Status("paid"), [s.value for s in Status])
try:
    Status("lost")
except ValueError as exc:
    print("ValueError:", exc)`,
      expectedOutput: `Status.PAID paid PAID
True ['pending', 'paid', 'shipped']
ValueError: 'lost' is not a valid Status`,
      explanation: "Converting raw input with `Status(value)` validates it in one step. Members are singletons, so `is` comparisons are safe and fast. Iteration follows definition order.",
    },
    {
      id: "abc-vs-protocol",
      title: "Nominal (ABC) vs structural (Protocol) interfaces",
      level: "advanced",
      language: "python",
      code: `from abc import ABC, abstractmethod
from typing import Protocol, runtime_checkable

class Notifier(ABC):
    @abstractmethod
    def send(self, to: str, message: str) -> str: ...

    def broadcast(self, recipients: list[str], message: str) -> list[str]:
        return [self.send(r, message) for r in recipients]   # template method

class EmailNotifier(Notifier):
    def send(self, to, message):
        return f"email to {to}: {message}"

class Incomplete(Notifier):
    pass

print(EmailNotifier().broadcast(["a@x.io", "b@x.io"], "hi"))
try:
    Incomplete()
except TypeError as exc:
    print("TypeError:", exc)

@runtime_checkable
class SupportsClose(Protocol):
    def close(self) -> None: ...

class TempFile:                      # does NOT inherit from SupportsClose
    def close(self) -> None:
        print("temp file removed")

print(isinstance(TempFile(), SupportsClose), isinstance(42, SupportsClose))`,
      expectedOutput: `['email to a@x.io: hi', 'email to b@x.io: hi']
TypeError: Can't instantiate abstract class Incomplete without an implementation for abstract method 'send'
True False`,
      explanation: "The ABC enforces its contract when you instantiate a subclass, and shares a concrete `broadcast` implementation. The Protocol is satisfied by any class with a `close` method, no inheritance required. The TypeError wording shown is from 3.12+.",
    },
    {
      id: "composition-real-world",
      title: "Real-world: composing a service from protocol-typed collaborators",
      level: "real-world",
      language: "python",
      code: `from dataclasses import dataclass, field
from typing import Protocol

class Notifier(Protocol):
    def send(self, to: str, message: str) -> None: ...

class Clock(Protocol):
    def today(self) -> str: ...

@dataclass
class InvoiceReminder:
    notifier: Notifier                 # composition: has-a, not is-a
    clock: Clock

    def remind(self, invoices: list[dict]) -> int:
        today = self.clock.today()
        overdue = [i for i in invoices if i["due"] < today and not i["paid"]]
        for inv in overdue:
            self.notifier.send(inv["email"], f"Invoice {inv['id']} was due {inv['due']}")
        return len(overdue)

# Test doubles: plain classes that happen to fit the protocols
@dataclass
class FakeNotifier:
    sent: list[tuple[str, str]] = field(default_factory=list)
    def send(self, to, message):
        self.sent.append((to, message))

class FixedClock:
    def today(self):
        return "2026-12-08"

notifier = FakeNotifier()
service = InvoiceReminder(notifier, FixedClock())
count = service.remind([
    {"id": 1, "email": "a@x.io", "due": "2026-11-30", "paid": False},
    {"id": 2, "email": "b@x.io", "due": "2026-12-31", "paid": False},
    {"id": 3, "email": "c@x.io", "due": "2026-10-01", "paid": True},
])
print(count, notifier.sent)`,
      expectedOutput: `1 [('a@x.io', 'Invoice 1 was due 2026-11-30')]`,
      explanation: "`InvoiceReminder` depends only on two small protocols, so production code can inject an SMTP notifier and a real clock while the test injects a fake notifier and a fixed date. No mocking library is needed and the type checker still verifies that the fakes match the protocols. ISO date strings compare correctly as strings, which keeps the example simple.",
    },
  ],

  internals: `### What @dataclass generates

At class creation, \`dataclasses\` collects fields from \`__annotations__\` (including inherited dataclass fields, in MRO order), then generates Python source for \`__init__\` (with defaults bound as closure variables, and \`default_factory\` calls inside the body), \`__repr__\`, \`__eq__\` (comparing field tuples, only for the same class), and optionally ordering methods, \`__hash__\` and \`__match_args__\`. It compiles that source with \`exec\`. With \`slots=True\` it must create a **new class object** (slots cannot be added to an existing class), which is why \`slots=True\` dataclasses had trouble with zero-argument \`super()\` before 3.14.

The hashing rules: \`eq=True, frozen=False\` → \`__hash__ = None\` (unhashable); \`eq=True, frozen=True\` → hash of the field tuple; \`unsafe_hash=True\` forces a hash (only safe if you never mutate).

### Enums

\`EnumMeta\` (\`EnumType\` since 3.11) turns each class attribute into an instance of the enum class, stored in \`_member_map_\` (by name) and \`_value2member_map_\` (by value), which makes \`Status("paid")\` a dict lookup.

### ABCs and Protocols

\`ABCMeta.__new__\` computes \`__abstractmethods__\`; \`object.__new__\` checks it. \`ABCMeta\` also supports *virtual subclasses* via \`register()\` and \`__subclasshook__\`, which is how \`isinstance([], collections.abc.Sequence)\` is True without \`list\` inheriting from it. \`runtime_checkable\` protocols implement \`__instancecheck__\` by checking \`hasattr\` for each protocol member, which is slower than a normal isinstance and does not verify signatures.`,

  mistakes: [
    {
      title: "Mutable default in a dataclass field",
      explanation: "Dataclasses refuse unhashable defaults to prevent shared-state bugs: `ValueError: mutable default <class 'list'> for field tags is not allowed: use default_factory`.",
      wrong: { language: "python", code: `@dataclass\nclass Post:\n    tags: list[str] = []` },
      right: { language: "python", code: `@dataclass\nclass Post:\n    tags: list[str] = field(default_factory=list)` },
    },
    {
      title: "Logging secrets through the generated repr",
      explanation: "The generated `__repr__` includes every field, so tokens and passwords end up in logs and error trackers. Exclude them.",
      wrong: { language: "python", code: `@dataclass\nclass Credentials:\n    user: str\n    api_key: str     # appears in repr() and logs` },
      right: { language: "python", code: `@dataclass\nclass Credentials:\n    user: str\n    api_key: str = field(repr=False)` },
    },
    {
      title: "Deep inheritance to share behaviour",
      explanation: "`class AdminUserWithAuditAndCache(AdminUser, AuditMixin, CacheMixin)` hierarchies become fragile. Compose collaborators instead.",
      wrong: { language: "python", code: `class EmailReportService(EmailSender, PdfRenderer, Scheduler):\n    ...` },
      right: { language: "python", code: `@dataclass\nclass ReportService:\n    sender: Sender\n    renderer: Renderer\n    scheduler: Scheduler` },
    },
    {
      title: "Trusting runtime_checkable isinstance for signatures",
      explanation: "`isinstance(obj, MyProtocol)` only checks that the attribute names exist. A `close(self, force)` method with a different signature still passes. Rely on static type checking for full verification.",
    },
  ],

  bestPractices: [
    "Use dataclasses (or attrs/pydantic where appropriate) for record-like classes instead of hand-written boilerplate.",
    "Make value objects `frozen=True`; use `replace()` to derive modified copies.",
    "Validate in `__post_init__`; hide secrets with `field(repr=False)`.",
    "Use Enums for closed sets of values and convert raw input with `MyEnum(value)` at the boundary.",
    "Define small Protocols for what a function needs; inject collaborators (composition) to keep code testable.",
  ],

  interview: [
    {
      question: "What does `@dataclass` generate, and when would you use `frozen=True`?",
      answer: "By default `__init__`, `__repr__` and `__eq__` (plus `__match_args__`); optionally ordering methods, `__hash__` and `__slots__`. `frozen=True` makes instances immutable (assignment raises FrozenInstanceError) and generates a hash, which suits value objects, dict keys and data shared between threads.",
      level: "beginner",
    },
    {
      question: "ABC vs Protocol: what is the difference?",
      answer: "An ABC is nominal: classes must inherit from it (or be registered), and instantiation fails if abstract methods are missing. It can share implementation. A Protocol is structural: any class with matching members satisfies it, checked by static type checkers (and optionally at runtime with `@runtime_checkable`). Protocols suit consumer-defined interfaces and third-party types.",
      level: "intermediate",
    },
    {
      question: "Why does `@dataclass` reject `tags: list = []`?",
      answer: "A default value is evaluated once and would be shared by every instance, the same bug as mutable default arguments. Dataclasses raise ValueError for unhashable defaults and require `field(default_factory=list)`, which calls the factory per instance.",
      level: "intermediate",
    },
    {
      question: "Why prefer composition over inheritance?",
      answer: "Composition creates looser coupling: collaborators can be swapped (in tests or at runtime), each class stays small, and changes to one collaborator do not ripple through a hierarchy. Inheritance exposes subclasses to parent implementation details and is best kept for true is-a relationships and framework extension points.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "order-model",
      title: "Model an order with dataclasses and an Enum",
      difficulty: "medium",
      language: "python",
      prompt: "Create `Status(Enum)` with PENDING, PAID, SHIPPED; a frozen `LineItem(sku: str, qty: int, unit_cents: int)` with validation (qty > 0, unit_cents >= 0); and a mutable `Order(id: int, items: list[LineItem], status: Status = Status.PENDING)` with a `total_cents` property and a method `pay()` that only works from PENDING (else raise `ValueError`).",
      requirements: ["`LineItem` is frozen and validates in `__post_init__`", "`Order.items` uses `default_factory=list` if given a default", "`pay()` changes the status and is idempotency-safe (paying twice raises)", "`repr(order)` is generated by the dataclass"],
      input: "o = Order(1, [LineItem(\"A\", 2, 500), LineItem(\"B\", 1, 250)]); o.pay(); o.total_cents",
      expectedOutput: "1250",
      hints: ["`@dataclass(frozen=True)` for LineItem.", "`if self.status is not Status.PENDING: raise ValueError(...)`."],
      checklist: [
        "`o.total_cents == 1250`",
        "After `o.pay()`, `o.status is Status.PAID`; a second `o.pay()` raises `ValueError`",
        "`LineItem(\"A\", 0, 100)` raises `ValueError`",
        "`LineItem(\"A\", 1, 100).qty = 5` raises `FrozenInstanceError`",
        "`Order(2, []).status is Status.PENDING`",
      ],
      solution: `from dataclasses import dataclass, field
from enum import Enum


class Status(Enum):
    PENDING = "pending"
    PAID = "paid"
    SHIPPED = "shipped"


@dataclass(frozen=True)
class LineItem:
    sku: str
    qty: int
    unit_cents: int

    def __post_init__(self):
        if self.qty <= 0:
            raise ValueError(f"qty must be positive, got {self.qty}")
        if self.unit_cents < 0:
            raise ValueError("price must not be negative")


@dataclass
class Order:
    id: int
    items: list[LineItem] = field(default_factory=list)
    status: Status = Status.PENDING

    @property
    def total_cents(self) -> int:
        return sum(i.qty * i.unit_cents for i in self.items)

    def pay(self) -> None:
        if self.status is not Status.PENDING:
            raise ValueError(f"cannot pay order {self.id} in status {self.status.value}")
        self.status = Status.PAID


o = Order(1, [LineItem("A", 2, 500), LineItem("B", 1, 250)])
o.pay()
print(o.total_cents, o.status)   # 1250 Status.PAID`,
      explanation: "Immutable line items prevent accidental edits after an order is priced; the order itself is a state machine whose transitions are guarded in methods. Integer cents avoid float rounding entirely.",
    },
    {
      kind: "self-check",
      id: "storage-protocol",
      title: "Program against a Protocol",
      difficulty: "hard",
      language: "python",
      prompt: "Define `KeyValueStore(Protocol)` with `get(key: str) -> str | None` and `set(key: str, value: str) -> None`. Write `InMemoryStore` (dict-based) that satisfies it without inheriting, and a function `cached_fetch(store: KeyValueStore, key: str, fetch: Callable[[str], str]) -> str` that returns the stored value or calls `fetch`, stores and returns the result. Show that `fetch` is called once for two lookups of the same key.",
      requirements: ["`InMemoryStore` does not inherit from the Protocol", "`cached_fetch` depends only on the Protocol", "Demonstrate call counting with a simple counter", "Code type-checks with mypy/pyright (describe what error a missing `set` method would produce)"],
      input: "cached_fetch(store, \"user:1\", fake_fetch) twice",
      expectedOutput: "fetch called 1 time(s); value = 'data for user:1'",
      hints: ["`from collections.abc import Callable` and `from typing import Protocol`.", "Count calls with a list or a nonlocal counter inside a closure."],
      checklist: [
        "Two `cached_fetch` calls for `\"user:1\"` call `fetch` exactly once",
        "Both calls return `'data for user:1'`",
        "`InMemoryStore` has no base classes besides `object`",
        "Explanation states that passing an object without `set` makes the checker report it is incompatible with `KeyValueStore`",
      ],
      solution: `from collections.abc import Callable
from typing import Protocol


class KeyValueStore(Protocol):
    def get(self, key: str) -> str | None: ...
    def set(self, key: str, value: str) -> None: ...


class InMemoryStore:
    def __init__(self) -> None:
        self._data: dict[str, str] = {}

    def get(self, key: str) -> str | None:
        return self._data.get(key)

    def set(self, key: str, value: str) -> None:
        self._data[key] = value


def cached_fetch(store: KeyValueStore, key: str, fetch: Callable[[str], str]) -> str:
    cached = store.get(key)
    if cached is not None:
        return cached
    value = fetch(key)
    store.set(key, value)
    return value


calls = 0


def fake_fetch(key: str) -> str:
    global calls
    calls += 1
    return f"data for {key}"


store = InMemoryStore()
cached_fetch(store, "user:1", fake_fetch)
value = cached_fetch(store, "user:1", fake_fetch)
print(f"fetch called {calls} time(s); value = {value!r}")
# fetch called 1 time(s); value = 'data for user:1'`,
      explanation: "`cached_fetch` works with any store shaped like the protocol: this in-memory one for tests, a Redis-backed one in production. If an object lacks `set`, mypy reports something like `Argument 1 to \"cached_fetch\" has incompatible type ...; expected \"KeyValueStore\"` with a note listing the missing member.",
    },
  ],

  quiz: [
    {
      id: "q-dc-generated",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which methods does a plain `@dataclass` generate by default? (Select all that apply)",
      options: ["`__init__`", "`__repr__`", "`__eq__`", "`__lt__`", "`__hash__` (a real hash function)"],
      answers: [0, 1, 2],
      explanation: "Ordering requires `order=True`. With the default `eq=True, frozen=False`, `__hash__` is set to None (unhashable).",
    },
    {
      id: "q-default-factory",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete: `tags: list[str] = field(________=list)`",
      accepted: ["default_factory"],
      explanation: "`default_factory` is called for each new instance, so every instance gets its own list.",
    },
    {
      id: "q-abc-error",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When does Python report that a subclass of an ABC forgot to implement an abstract method?",
      options: ["At import time", "When the class statement runs", "When you try to instantiate the subclass", "When the missing method is called"],
      answer: 2,
      explanation: "Instantiation raises TypeError because `__abstractmethods__` is not empty. Defining the class is allowed (it might be an intermediate abstract class).",
    },
    {
      id: "q-protocol",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A class must inherit from a `typing.Protocol` to be accepted where that protocol type is expected.",
      answer: false,
      explanation: "Protocols are structural: matching members are enough. Inheriting is allowed but not required.",
    },
    {
      id: "q-enum-lookup",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With `class Color(Enum): RED = 1`, what is `Color(1) is Color.RED`?",
      options: ["True", "False", "ValueError", "TypeError"],
      answer: 0,
      explanation: "Enum members are singletons; lookup by value returns the same member object.",
    },
  ],

  recap: [
    "`@dataclass` generates init/repr/eq from annotations; use `field(default_factory=...)` for mutable defaults.",
    "`frozen=True` gives immutable, hashable value objects; `order=True` compares fields as tuples; `slots=True` saves memory.",
    "Enums replace magic strings with validated, named singletons.",
    "ABCs enforce interfaces through inheritance and can share implementation; Protocols describe interfaces by shape.",
    "Compose small collaborators typed by Protocols for flexible, testable code.",
  ],

  flashcards: [
    { id: "fc-postinit", kind: "syntax", front: "Where do you validate dataclass fields?", back: "In `__post_init__(self)`, called after the generated `__init__`." },
    { id: "fc-frozen", kind: "definition", front: "Effect of `@dataclass(frozen=True)`", back: "Assignments raise FrozenInstanceError; a `__hash__` based on fields is generated." },
    { id: "fc-protocol", kind: "concept", front: "Nominal vs structural typing", back: "Nominal: compatible if it inherits (ABC). Structural: compatible if it has the right members (Protocol)." },
    { id: "fc-repr-false", kind: "mistake", front: "How to keep an API key out of a dataclass repr?", back: "`api_key: str = field(repr=False)`" },
  ],

  references: [
    { label: "Python docs: dataclasses", url: "https://docs.python.org/3/library/dataclasses.html" },
    { label: "Python docs: enum", url: "https://docs.python.org/3/library/enum.html" },
    { label: "Python docs: abc", url: "https://docs.python.org/3/library/abc.html" },
    { label: "Typing docs: Protocols and structural subtyping", url: "https://typing.python.org/en/latest/spec/protocol.html" },
  ],
};

const objectOrientedPython: Module = {
  slug: "object-oriented-python",
  title: "Object-Oriented Python",
  level: "intermediate",
  introduction: `Python's object model is uniform and open: your classes can behave exactly like built-in types. This module teaches classes from the ground up (attributes, methods, properties, inheritance and the MRO), the special methods that integrate objects with Python syntax, and the modern tools for modelling data and interfaces: dataclasses, enums, abstract base classes and protocols.`,
  objectives: [
    "Write classes with correct attribute, method and property design",
    "Implement the data-model methods that make objects printable, comparable, hashable and iterable",
    "Model records and value objects with dataclasses and closed sets with Enum",
    "Define interfaces with ABCs or Protocols and compose objects for testability",
  ],
  lessons: [classesAndDunderMethods, dataclassesAbcsAndProtocols],
  quiz: [
    {
      id: "m5-dataclass-hash",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want to use `Point(x, y)` instances as dictionary keys. Which definition is simplest and correct?",
      options: ["`@dataclass class Point`", "`@dataclass(frozen=True) class Point`", "`@dataclass(order=True) class Point`", "A plain class with only `__eq__`"],
      answer: 1,
      explanation: "Frozen dataclasses are immutable and generate a field-based `__hash__`. The default dataclass and a class with only `__eq__` are unhashable.",
    },
    {
      id: "m5-repr",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which method controls how an object is displayed inside a printed list?",
      options: ["`__str__`", "`__repr__`", "`__format__`", "`__name__`"],
      answer: 1,
      explanation: "Containers display their elements with `repr()`.",
    },
    {
      id: "m5-property",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Turning a public attribute into a `@property` later forces every caller to change `obj.x` to `obj.x()`.",
      answer: false,
      explanation: "Properties are accessed exactly like attributes, which is why you can start with plain attributes and add logic later.",
    },
    {
      id: "m5-protocol-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your function needs \"anything with a `.read(n) -> bytes` method\", including third-party file-like objects you cannot modify. What should the parameter type be?",
      options: ["An ABC the third-party classes must inherit from", "A `typing.Protocol` with `read`", "`object`", "`io.BytesIO`"],
      answer: 1,
      explanation: "A Protocol is satisfied structurally, so existing classes fit without modification and the type checker still verifies them.",
    },
    {
      id: "m5-notimplemented",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A class's `__eq__` returns `NotImplemented` for non-instances. For `obj == 3`, after `int` also declines, what does Python do?",
      options: ["Raises TypeError", "Compares identity, returning False", "Returns NotImplemented to the caller", "Returns True"],
      answer: 1,
      explanation: "For `==`, when both sides return NotImplemented Python falls back to identity (`obj is 3`), which is False.",
    },
  ],
  assignment: {
    title: "A typed inventory domain model",
    brief: "Model a small warehouse domain: products, stock levels, reservations and notifications. Use the tools from this module so that the model is hard to misuse and easy to test.",
    requirements: [
      "Frozen dataclasses for `Sku` and `Money` (integer cents) with validation in `__post_init__`; `Money` supports `+` and comparison",
      "An `Enum` for reservation status with guarded transitions",
      "A `Warehouse` class with `__len__`, `__contains__` and `__iter__` over its products, and a read-only `total_value` property",
      "A `Notifier` Protocol injected into the warehouse for low-stock alerts; a fake notifier used in a demo script",
      "Helpful `__repr__` on every class",
    ],
    acceptanceCriteria: [
      "Invalid values (negative stock, unknown status) raise clear exceptions at construction time",
      "`Money` and `Sku` instances work as dict keys and in sets",
      "Reserving more than available stock raises, and successful reservations trigger a notification only when stock drops below a threshold",
      "No class uses a mutable class attribute or mutable default",
    ],
    stretchGoals: ["Add `slots=True` and measure memory for 1 million `Sku` objects with `tracemalloc`", "Implement `Warehouse` as a `collections.abc.Mapping` from Sku to quantity"],
  },
  summary: [
    "Classes bundle state and behaviour; methods are functions bound to instances; properties add logic to attribute access.",
    "Dunder methods connect your types to Python syntax: printing, equality, hashing, operators, containers and iteration.",
    "Dataclasses and enums remove boilerplate and magic values; frozen dataclasses make excellent value objects.",
    "ABCs (nominal) and Protocols (structural) define interfaces; composition with injected collaborators keeps code flexible.",
  ],
};

export default objectOrientedPython;
