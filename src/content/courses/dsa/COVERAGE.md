# DSA course: curriculum coverage

Maps every bullet in `task.md` lines 987–1027 (Course 10: Data Structures and Algorithms)
to the module and lesson that teaches it.

Format: `module-slug` → `lesson-slug` (subtopic, where useful).

## Topics

| Bullet | Module | Lesson |
|---|---|---|
| Complexity analysis | 01 `complexity-analysis` | `big-o-time-complexity`, `space-complexity-and-amortized-analysis` |
| Big O | 01 `complexity-analysis` | `big-o-time-complexity` |
| Time complexity | 01 `complexity-analysis` | `big-o-time-complexity` |
| Space complexity | 01 `complexity-analysis` | `space-complexity-and-amortized-analysis` |
| Arrays | 02 `arrays-and-strings` | `arrays` |
| Strings | 02 `arrays-and-strings` | `strings` |
| Hash maps | 03 `hash-maps-and-sets` | `hash-map-internals`, `maps-and-sets` |
| Sets | 03 `hash-maps-and-sets` | `maps-and-sets` |
| Linked lists | 04 `linked-lists` | `singly-and-doubly-linked-lists`, `linked-list-techniques` |
| Stacks | 05 `stacks-queues-and-deques` | `stacks` |
| Queues | 05 `stacks-queues-and-deques` | `queues-and-deques` |
| Deques | 05 `stacks-queues-and-deques` | `queues-and-deques` |
| Trees | 09 `trees-and-bsts` | `binary-trees` (terminology, traversals) |
| Binary trees | 09 `trees-and-bsts` | `binary-trees` |
| BST | 09 `trees-and-bsts` | `binary-search-trees` |
| Heaps | 10 `heaps-and-tries` | `heaps-and-priority-queues` |
| Tries | 10 `heaps-and-tries` | `tries` |
| Graphs | 11 `graphs` | `graph-representation-and-traversal` |
| BFS | 11 `graphs` | `graph-representation-and-traversal` (BFS and shortest paths in unweighted graphs) |
| DFS | 11 `graphs` | `graph-representation-and-traversal` (DFS: recursive and iterative) |
| Sorting | 07 `sorting-and-searching` | `sorting-algorithms` |
| Searching | 07 `sorting-and-searching` | `binary-search` (linear and binary search) |
| Recursion | 06 `recursion-and-backtracking` | `recursion` |
| Backtracking | 06 `recursion-and-backtracking` | `backtracking` |
| Two pointers | 08 `array-techniques` | `two-pointers` |
| Sliding window | 08 `array-techniques` | `sliding-window` |
| Prefix sums | 08 `array-techniques` | `prefix-sums` |
| Binary search | 07 `sorting-and-searching` | `binary-search` |
| Greedy algorithms | 12 `greedy-and-dynamic-programming` | `greedy-algorithms` |
| Dynamic programming | 12 `greedy-and-dynamic-programming` | `dynamic-programming-fundamentals`, `multidimensional-dynamic-programming` |
| Graph algorithms | 11 `graphs` | `shortest-paths-and-topological-sort` (Dijkstra, Bellman-Ford, topological sort), `union-find-and-minimum-spanning-trees` (union-find, Kruskal, Prim) |
| Common interview patterns | 13 `interview-patterns` | `problem-solving-framework` (signal → pattern map), `intervals-and-bit-manipulation` |

## Requirement: coding problems with test cases, hints, difficulty levels and solutions

Every lesson in all 13 modules has 3 code exercises in JavaScript, of increasing difficulty
(easy/medium/hard), each with progressive hints, visible and hidden test cases, a reference
solution and an explanation. The content validator runs every solution against its tests and
checks that every starter fails them.
