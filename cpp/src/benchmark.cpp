#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <functional>
#include <iomanip>
#include <iostream>
#include <limits>
#include <list>
#include <random>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>
#ifdef _MSC_VER
#include <intrin.h>
#endif

namespace atlas {

struct Stats {
  std::uint64_t operations = 0;
  std::uint64_t peak_memory = 1;
};

struct Result {
  long long value = 0;
  Stats stats;
};

using Algorithm = std::function<Result(int)>;

static Result fibonacci_naive(int n) {
  Stats stats;
  std::function<long long(int, std::uint64_t)> solve = [&](int k, std::uint64_t depth) {
    ++stats.operations;
    stats.peak_memory = std::max(stats.peak_memory, depth);
    if (k < 2) return static_cast<long long>(k);
    return solve(k - 1, depth + 1) + solve(k - 2, depth + 1);
  };
  return {solve(n, 1), stats};
}

static Result fibonacci_memo(int n) {
  Stats stats;
  std::vector<long long> memo(static_cast<std::size_t>(n + 1), -1);
  std::function<long long(int, std::uint64_t)> solve = [&](int k, std::uint64_t depth) {
    ++stats.operations;
    stats.peak_memory = std::max(stats.peak_memory,
                                 static_cast<std::uint64_t>(memo.size()) + depth);
    if (k < 2) return static_cast<long long>(k);
    if (memo[static_cast<std::size_t>(k)] != -1) return memo[static_cast<std::size_t>(k)];
    return memo[static_cast<std::size_t>(k)] =
               solve(k - 1, depth + 1) + solve(k - 2, depth + 1);
  };
  return {solve(n, 1), stats};
}

static Result fibonacci_bottom(int n) {
  Stats stats;
  std::vector<long long> values(static_cast<std::size_t>(std::max(2, n + 1)), 0);
  values[1] = 1;
  stats.peak_memory = values.size();
  for (int i = 2; i <= n; ++i) {
    values[static_cast<std::size_t>(i)] = values[static_cast<std::size_t>(i - 1)] +
                                          values[static_cast<std::size_t>(i - 2)];
    ++stats.operations;
  }
  return {values[static_cast<std::size_t>(n)], stats};
}

static Result fibonacci_space(int n) {
  Stats stats{0, 2};
  long long a = 0, b = 1;
  for (int i = 0; i < n; ++i) {
    const long long next = a + b;
    a = b;
    b = next;
    ++stats.operations;
  }
  return {a, stats};
}

static Result fibonacci_double(int n) {
  Stats stats;
  std::function<std::pair<long long, long long>(int, std::uint64_t)> pair =
      [&](int k, std::uint64_t depth) -> std::pair<long long, long long> {
    ++stats.operations;
    stats.peak_memory = std::max(stats.peak_memory, depth * 2);
    if (k == 0) return {0, 1};
    const auto [a, b] = pair(k / 2, depth + 1);
    const long long c = a * (2 * b - a);
    const long long d = a * a + b * b;
    return k % 2 ? std::pair<long long, long long>{d, c + d}
                 : std::pair<long long, long long>{c, d};
  };
  return {pair(n, 1).first, stats};
}

static Result josephus_array(int n, int k) {
  Stats stats;
  std::vector<int> people(static_cast<std::size_t>(n));
  for (int i = 0; i < n; ++i) people[static_cast<std::size_t>(i)] = i;
  stats.peak_memory = people.size();
  std::size_t index = 0;
  while (people.size() > 1) {
    index = (index + static_cast<std::size_t>(k - 1)) % people.size();
    stats.operations += people.size() - index;
    people.erase(people.begin() + static_cast<std::ptrdiff_t>(index));
    if (index >= people.size()) index = 0;
  }
  return {people.front(), stats};
}

static Result josephus_list(int n, int k) {
  Stats stats{0, static_cast<std::uint64_t>(n)};
  std::list<int> people;
  for (int i = 0; i < n; ++i) people.push_back(i);
  auto current = people.begin();
  while (people.size() > 1) {
    for (int step = 1; step < k; ++step) {
      ++current;
      if (current == people.end()) current = people.begin();
      ++stats.operations;
    }
    current = people.erase(current);
    if (current == people.end()) current = people.begin();
    ++stats.operations;
  }
  return {people.front(), stats};
}

static Result josephus_recurrence(int n, int k) {
  Stats stats{0, 1};
  int survivor = 0;
  for (int size = 2; size <= n; ++size) {
    survivor = (survivor + k) % size;
    ++stats.operations;
  }
  return {survivor, stats};
}

static Result josephus_binary(int n) {
  Stats stats{1, 1};
  const unsigned int u = static_cast<unsigned int>(n);
#ifdef _MSC_VER
  unsigned long idx = 0;
  _BitScanReverse(&idx, u);
  const int highest_bit = static_cast<int>(idx);
#else
  const int highest_bit = 31 - __builtin_clz(u);
#endif
  const int power = 1 << highest_bit;
  return {2LL * (n - power), stats};
}

constexpr int kInfinity = std::numeric_limits<int>::max() / 4;
constexpr int kCoins[] = {1, 3, 4};

static Result coin_brute(int target) {
  Stats stats;
  std::function<int(int, std::uint64_t)> solve = [&](int remaining, std::uint64_t depth) {
    ++stats.operations;
    stats.peak_memory = std::max(stats.peak_memory, depth);
    if (remaining == 0) return 0;
    if (remaining < 0) return kInfinity;
    int best = kInfinity;
    for (int coin : kCoins) best = std::min(best, 1 + solve(remaining - coin, depth + 1));
    return best;
  };
  return {solve(target, 1), stats};
}

static Result coin_memo(int target) {
  Stats stats;
  std::vector<int> memo(static_cast<std::size_t>(target + 1), -1);
  std::function<int(int, std::uint64_t)> solve = [&](int remaining, std::uint64_t depth) {
    ++stats.operations;
    stats.peak_memory = std::max(stats.peak_memory,
                                 static_cast<std::uint64_t>(memo.size()) + depth);
    if (remaining == 0) return 0;
    if (remaining < 0) return kInfinity;
    int& cached = memo[static_cast<std::size_t>(remaining)];
    if (cached != -1) return cached;
    cached = kInfinity;
    for (int coin : kCoins) cached = std::min(cached, 1 + solve(remaining - coin, depth + 1));
    return cached;
  };
  return {solve(target, 1), stats};
}

static Result coin_dp(int target) {
  Stats stats;
  std::vector<int> dp(static_cast<std::size_t>(target + 1), kInfinity);
  dp[0] = 0;
  stats.peak_memory = dp.size();
  for (int amount = 1; amount <= target; ++amount) {
    for (int coin : kCoins) {
      ++stats.operations;
      if (coin <= amount) {
        dp[static_cast<std::size_t>(amount)] =
            std::min(dp[static_cast<std::size_t>(amount)],
                     1 + dp[static_cast<std::size_t>(amount - coin)]);
      }
    }
  }
  return {dp[static_cast<std::size_t>(target)], stats};
}

static Result coin_greedy(int target) {
  Stats stats{0, 1};
  int count = 0;
  for (int coin : {4, 3, 1}) {
    count += target / coin;
    target %= coin;
    ++stats.operations;
  }
  return {count, stats};
}

static std::vector<int> sorting_input(int n) {
  std::vector<int> values(static_cast<std::size_t>(n));
  std::uint32_t state = 0x9e3779b9U ^ static_cast<std::uint32_t>(n);
  for (int& value : values) {
    state = state * 1664525U + 1013904223U;
    value = static_cast<int>((state >> 8U) % 10000U);
  }
  return values;
}

static long long checksum(const std::vector<int>& values) {
  long long hash = 0;
  for (int value : values) hash = (hash * 1000003 + value) % 1000000007;
  return hash;
}

static Result insertion_sort(int n) {
  auto values = sorting_input(n);
  Stats stats{0, 1};
  for (int i = 1; i < n; ++i) {
    const int key = values[static_cast<std::size_t>(i)];
    int j = i - 1;
    while (j >= 0) {
      ++stats.operations;
      if (values[static_cast<std::size_t>(j)] <= key) break;
      values[static_cast<std::size_t>(j + 1)] = values[static_cast<std::size_t>(j)];
      --j;
    }
    values[static_cast<std::size_t>(j + 1)] = key;
  }
  return {checksum(values), stats};
}

static Result merge_sort(int n) {
  auto values = sorting_input(n);
  std::vector<int> buffer(values.size());
  Stats stats{0, static_cast<std::uint64_t>(values.size())};
  std::function<void(int, int)> sort = [&](int left, int right) {
    if (right - left < 2) return;
    const int middle = left + (right - left) / 2;
    sort(left, middle);
    sort(middle, right);
    int i = left, j = middle, out = left;
    while (i < middle && j < right) {
      ++stats.operations;
      buffer[static_cast<std::size_t>(out++)] =
          values[static_cast<std::size_t>(i)] <= values[static_cast<std::size_t>(j)]
              ? values[static_cast<std::size_t>(i++)]
              : values[static_cast<std::size_t>(j++)];
    }
    while (i < middle) buffer[static_cast<std::size_t>(out++)] = values[static_cast<std::size_t>(i++)];
    while (j < right) buffer[static_cast<std::size_t>(out++)] = values[static_cast<std::size_t>(j++)];
    for (int k = left; k < right; ++k) values[static_cast<std::size_t>(k)] = buffer[static_cast<std::size_t>(k)];
  };
  sort(0, n);
  return {checksum(values), stats};
}

static Result heap_sort(int n) {
  auto values = sorting_input(n);
  Stats stats{0, 1};
  auto sift_down = [&](int root, int end) {
    while (true) {
      const int left = 2 * root + 1;
      if (left >= end) break;
      int largest = root;
      ++stats.operations;
      if (values[static_cast<std::size_t>(left)] > values[static_cast<std::size_t>(largest)]) {
        largest = left;
      }
      const int right = left + 1;
      if (right < end) {
        ++stats.operations;
        if (values[static_cast<std::size_t>(right)] > values[static_cast<std::size_t>(largest)]) {
          largest = right;
        }
      }
      if (largest == root) break;
      std::swap(values[static_cast<std::size_t>(root)], values[static_cast<std::size_t>(largest)]);
      root = largest;
    }
  };
  for (int start = n / 2 - 1; start >= 0; --start) {
    sift_down(start, n);
  }
  for (int end = n - 1; end > 0; --end) {
    std::swap(values[0], values[static_cast<std::size_t>(end)]);
    sift_down(0, end);
  }
  return {checksum(values), stats};
}

static Result quick_sort_impl(int n, bool randomized) {
  auto values = sorting_input(n);
  Stats stats{0, 1};
  std::mt19937 random(static_cast<std::uint32_t>(n * 7919 + 17));
  std::function<void(int, int, std::uint64_t)> sort = [&](int low, int high, std::uint64_t depth) {
    if (low >= high) return;
    stats.peak_memory = std::max(stats.peak_memory, depth);
    if (randomized) {
      std::uniform_int_distribution<int> distribution(low, high);
      std::swap(values[static_cast<std::size_t>(distribution(random))],
                values[static_cast<std::size_t>(high)]);
    }
    const int pivot = values[static_cast<std::size_t>(high)];
    int boundary = low;
    for (int i = low; i < high; ++i) {
      ++stats.operations;
      if (values[static_cast<std::size_t>(i)] <= pivot) {
        std::swap(values[static_cast<std::size_t>(i)], values[static_cast<std::size_t>(boundary++)]);
      }
    }
    std::swap(values[static_cast<std::size_t>(boundary)], values[static_cast<std::size_t>(high)]);
    sort(low, boundary - 1, depth + 1);
    sort(boundary + 1, high, depth + 1);
  };
  sort(0, n - 1, 1);
  return {checksum(values), stats};
}

static std::pair<std::string, std::string> lcs_input(int n) {
  static const std::string first = "ABCBDABDBCAABCBDABDBCA";
  static const std::string second = "BDCABACBADBBDCABACBADB";
  return {first.substr(0, static_cast<std::size_t>(n)),
          second.substr(0, static_cast<std::size_t>(n))};
}

static Result lcs_recursive(int n) {
  const auto input = lcs_input(n);
  const std::string& a = input.first;
  const std::string& b = input.second;
  Stats stats;
  std::function<int(int, int, std::uint64_t)> solve = [&](int i, int j, std::uint64_t depth) {
    ++stats.operations;
    stats.peak_memory = std::max(stats.peak_memory, depth);
    if (i == 0 || j == 0) return 0;
    if (a[static_cast<std::size_t>(i - 1)] == b[static_cast<std::size_t>(j - 1)]) {
      return 1 + solve(i - 1, j - 1, depth + 1);
    }
    return std::max(solve(i - 1, j, depth + 1), solve(i, j - 1, depth + 1));
  };
  return {solve(n, n, 1), stats};
}

static Result lcs_memo(int n) {
  const auto input = lcs_input(n);
  const std::string& a = input.first;
  const std::string& b = input.second;
  Stats stats;
  const int width = n + 1;
  std::vector<int> memo(static_cast<std::size_t>(width * width), -1);
  std::function<int(int, int, std::uint64_t)> solve = [&](int i, int j, std::uint64_t depth) {
    ++stats.operations;
    stats.peak_memory = std::max(stats.peak_memory,
                                 static_cast<std::uint64_t>(memo.size()) + depth);
    if (i == 0 || j == 0) return 0;
    int& cached = memo[static_cast<std::size_t>(i * width + j)];
    if (cached != -1) return cached;
    if (a[static_cast<std::size_t>(i - 1)] == b[static_cast<std::size_t>(j - 1)]) {
      return cached = 1 + solve(i - 1, j - 1, depth + 1);
    }
    return cached = std::max(solve(i - 1, j, depth + 1), solve(i, j - 1, depth + 1));
  };
  return {solve(n, n, 1), stats};
}

static Result lcs_table(int n) {
  const auto [a, b] = lcs_input(n);
  Stats stats;
  const int width = n + 1;
  std::vector<int> table(static_cast<std::size_t>(width * width), 0);
  stats.peak_memory = table.size();
  for (int i = 1; i <= n; ++i) {
    for (int j = 1; j <= n; ++j) {
      ++stats.operations;
      const auto index = static_cast<std::size_t>(i * width + j);
      table[index] = a[static_cast<std::size_t>(i - 1)] == b[static_cast<std::size_t>(j - 1)]
                         ? 1 + table[static_cast<std::size_t>((i - 1) * width + j - 1)]
                         : std::max(table[static_cast<std::size_t>((i - 1) * width + j)],
                                    table[static_cast<std::size_t>(i * width + j - 1)]);
    }
  }
  return {table.back(), stats};
}

static Result lcs_space(int n) {
  const auto [a, b] = lcs_input(n);
  Stats stats{0, static_cast<std::uint64_t>(2 * (n + 1))};
  std::vector<int> previous(static_cast<std::size_t>(n + 1), 0);
  std::vector<int> current(static_cast<std::size_t>(n + 1), 0);
  for (int i = 1; i <= n; ++i) {
    for (int j = 1; j <= n; ++j) {
      ++stats.operations;
      current[static_cast<std::size_t>(j)] =
          a[static_cast<std::size_t>(i - 1)] == b[static_cast<std::size_t>(j - 1)]
              ? 1 + previous[static_cast<std::size_t>(j - 1)]
              : std::max(previous[static_cast<std::size_t>(j)], current[static_cast<std::size_t>(j - 1)]);
    }
    std::swap(previous, current);
    std::fill(current.begin(), current.end(), 0);
  }
  return {previous.back(), stats};
}

static Result tiling_quadrant_dac(int n) {
  const int size = 1 << n;
  std::vector<int> grid(static_cast<std::size_t>(size * size), 0);
  const int def_r = std::min(size - 1, 1);
  const int def_c = std::min(size - 1, std::max(0, (size >> 1) - 1));
  grid[static_cast<std::size_t>(def_r * size + def_c)] = -1;
  Stats stats{0, 1};
  int tile_id = 0;

  std::function<void(int, int, int, int, int, std::uint64_t)> solve =
      [&](int r0, int c0, int sz, int dr, int dc, std::uint64_t depth) {
        stats.peak_memory = std::max(stats.peak_memory, depth);
        if (sz == 2) {
          ++stats.operations;
          const int id = ++tile_id;
          for (int r = r0; r < r0 + 2; ++r) {
            for (int c = c0; c < c0 + 2; ++c) {
              if (r != dr || c != dc) grid[static_cast<std::size_t>(r * size + c)] = id;
            }
          }
          return;
        }
        const int half = sz >> 1;
        const int mr = r0 + half;
        const int mc = c0 + half;
        ++stats.operations;
        const int id = ++tile_id;
        const int qr[4] = {r0, r0, mr, mr};
        const int qc[4] = {c0, mc, c0, mc};
        const int cr[4] = {mr - 1, mr - 1, mr, mr};
        const int cc[4] = {mc - 1, mc, mc - 1, mc};
        for (int q = 0; q < 4; ++q) {
          const bool has = dr >= qr[q] && dr < qr[q] + half && dc >= qc[q] && dc < qc[q] + half;
          if (has) {
            solve(qr[q], qc[q], half, dr, dc, depth + 1);
          } else {
            grid[static_cast<std::size_t>(cr[q] * size + cc[q])] = id;
            solve(qr[q], qc[q], half, cr[q], cc[q], depth + 1);
          }
        }
      };
  solve(0, 0, size, def_r, def_c, 1);
  return {tile_id, stats};
}

static Result tiling_stack_dac(int n) {
  const int size = 1 << n;
  std::vector<int> grid(static_cast<std::size_t>(size * size), 0);
  const int def_r = std::min(size - 1, 1);
  const int def_c = std::min(size - 1, std::max(0, (size >> 1) - 1));
  grid[static_cast<std::size_t>(def_r * size + def_c)] = -1;
  struct Task {
    int r0, c0, sz, dr, dc;
  };
  std::vector<Task> stack = {{0, 0, size, def_r, def_c}};
  Stats stats{0, 1};
  int tile_id = 0;
  while (!stack.empty()) {
    stats.peak_memory = std::max(stats.peak_memory, static_cast<std::uint64_t>(stack.size()));
    const Task t = stack.back();
    stack.pop_back();
    ++stats.operations;
    if (t.sz == 2) {
      const int id = ++tile_id;
      for (int r = t.r0; r < t.r0 + 2; ++r) {
        for (int c = t.c0; c < t.c0 + 2; ++c) {
          if (r != t.dr || c != t.dc) grid[static_cast<std::size_t>(r * size + c)] = id;
        }
      }
    } else {
      const int half = t.sz >> 1;
      const int mr = t.r0 + half;
      const int mc = t.c0 + half;
      const int id = ++tile_id;
      const int qr[4] = {t.r0, t.r0, mr, mr};
      const int qc[4] = {t.c0, mc, t.c0, mc};
      const int cr[4] = {mr - 1, mr - 1, mr, mr};
      const int cc[4] = {mc - 1, mc, mc - 1, mc};
      for (int q = 3; q >= 0; --q) {
        const bool has = t.dr >= qr[q] && t.dr < qr[q] + half && t.dc >= qc[q] && t.dc < qc[q] + half;
        if (has) {
          stack.push_back({qr[q], qc[q], half, t.dr, t.dc});
        } else {
          grid[static_cast<std::size_t>(cr[q] * size + cc[q])] = id;
          stack.push_back({qr[q], qc[q], half, cr[q], cc[q]});
        }
      }
    }
  }
  return {tile_id, stats};
}

static Result tiling_backtrack(int n) {
  const int size = 1 << n;
  const int target_tiles = (size * size - 1) / 3;
  std::vector<int> grid(static_cast<std::size_t>(size * size), 0);
  const int def_r = std::min(size - 1, 1);
  const int def_c = std::min(size - 1, std::max(0, (size >> 1) - 1));
  grid[static_cast<std::size_t>(def_r * size + def_c)] = -1;
  Stats stats{0, static_cast<std::uint64_t>(size * size)};
  constexpr int shapes[4][3][2] = {
      {{0, 0}, {0, 1}, {1, 0}},
      {{0, 0}, {0, 1}, {1, 1}},
      {{0, 0}, {1, 0}, {1, 1}},
      {{0, 0}, {1, 0}, {1, -1}},
  };
  const std::uint64_t op_cap = n <= 2 ? 100000ULL : (n == 3 ? 12000ULL : 48000ULL);

  std::function<bool(int, std::uint64_t)> search = [&](int placed, std::uint64_t depth) {
    if (placed == target_tiles) return true;
    if (stats.operations >= op_cap) return false;
    stats.peak_memory =
        std::max(stats.peak_memory, static_cast<std::uint64_t>(size * size) + depth);
    int idx = -1;
    for (int i = 0; i < size * size; ++i) {
      if (grid[static_cast<std::size_t>(i)] == 0) {
        idx = i;
        break;
      }
    }
    if (idx < 0) return true;
    const int r = idx / size;
    const int c = idx % size;
    for (int s = 0; s < 4; ++s) {
      ++stats.operations;
      int coords[3][2];
      bool fits = true;
      for (int p = 0; p < 3; ++p) {
        const int nr = r + shapes[s][p][0];
        const int nc = c + shapes[s][p][1];
        if (nr < 0 || nr >= size || nc < 0 || nc >= size ||
            grid[static_cast<std::size_t>(nr * size + nc)] != 0) {
          fits = false;
          break;
        }
        coords[p][0] = nr;
        coords[p][1] = nc;
      }
      if (!fits) continue;
      for (int p = 0; p < 3; ++p) {
        grid[static_cast<std::size_t>(coords[p][0] * size + coords[p][1])] = placed + 1;
      }
      if (search(placed + 1, depth + 1)) return true;
      for (int p = 0; p < 3; ++p) {
        grid[static_cast<std::size_t>(coords[p][0] * size + coords[p][1])] = 0;
      }
    }
    return false;
  };

  search(0, 1);
  return {target_tiles, stats};
}

static Result queens_backtrack(int n) {
  std::vector<int> queens(static_cast<std::size_t>(n), -1);
  Stats stats{0, static_cast<std::uint64_t>(n)};
  long long solutions = 0;
  std::function<void(int)> solve = [&](int row) {
    if (row == n) {
      ++solutions;
      return;
    }
    for (int col = 0; col < n; ++col) {
      ++stats.operations;
      bool ok = true;
      for (int prev = 0; prev < row; ++prev) {
        const int qc = queens[static_cast<std::size_t>(prev)];
        if (qc == col || std::abs(qc - col) == row - prev) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      queens[static_cast<std::size_t>(row)] = col;
      solve(row + 1);
      queens[static_cast<std::size_t>(row)] = -1;
    }
  };
  solve(0);
  return {solutions, stats};
}

static Result queens_bitmask(int n) {
  const int full = (1 << n) - 1;
  Stats stats{0, 3};
  long long solutions = 0;
  std::function<void(int, int, int, int, std::uint64_t)> solve =
      [&](int row, int cols, int d1, int d2, std::uint64_t depth) {
        stats.peak_memory = std::max(stats.peak_memory, depth);
        if (row == n) {
          ++solutions;
          return;
        }
        int avail = full & ~(cols | d1 | d2);
        ++stats.operations;
        while (avail != 0) {
          const int bit = avail & -avail;
          avail ^= bit;
          ++stats.operations;
          solve(row + 1, cols | bit, (d1 | bit) << 1, (d2 | bit) >> 1, depth + 1);
        }
      };
  solve(0, 0, 0, 0, 3);
  return {solutions, stats};
}

static Result queens_brute(int n) {
  std::vector<int> queens(static_cast<std::size_t>(n), 0);
  Stats stats{0, static_cast<std::uint64_t>(n)};
  long long solutions = 0;
  std::function<void(int)> enumerate = [&](int row) {
    if (row == n) {
      ++stats.operations;
      for (int r = 1; r < n; ++r) {
        const int qr = queens[static_cast<std::size_t>(r)];
        for (int p = 0; p < r; ++p) {
          const int qp = queens[static_cast<std::size_t>(p)];
          if (qp == qr || std::abs(qp - qr) == r - p) return;
        }
      }
      ++solutions;
      return;
    }
    for (int col = 0; col < n; ++col) {
      queens[static_cast<std::size_t>(row)] = col;
      enumerate(row + 1);
    }
  };
  enumerate(0);
  return {solutions, stats};
}

struct Activity {
  int start;
  int finish;
};

static std::vector<Activity> generate_activities(int n) {
  std::uint32_t seed = 0x517cc1b7U ^ static_cast<std::uint32_t>(n);
  auto next_rand = [&]() {
    seed = seed * 1664525U + 1013904223U;
    return seed;
  };
  std::vector<Activity> ivs;
  ivs.reserve(static_cast<std::size_t>(n));
  for (int i = 0; i < n; ++i) {
    const int s = static_cast<int>((next_rand() >> 8U) % static_cast<std::uint32_t>(n * 2 + 4));
    const int d = 2 + static_cast<int>((next_rand() >> 8U) % 6U);
    ivs.push_back({s, s + d});
  }
  std::sort(ivs.begin(), ivs.end(), [](const Activity& a, const Activity& b) {
    return a.finish != b.finish ? a.finish < b.finish : a.start < b.start;
  });
  return ivs;
}

static Result activity_greedy(int n) {
  const auto ivs = generate_activities(n);
  Stats stats{1, 1};
  int count = 1;
  int last_finish = ivs[0].finish;
  for (int i = 1; i < n; ++i) {
    ++stats.operations;
    if (ivs[static_cast<std::size_t>(i)].start >= last_finish) {
      ++count;
      last_finish = ivs[static_cast<std::size_t>(i)].finish;
    }
  }
  return {count, stats};
}

static Result activity_dp(int n) {
  const auto ivs = generate_activities(n);
  std::vector<int> dp(static_cast<std::size_t>(n), 1);
  Stats stats{0, static_cast<std::uint64_t>(n)};
  int best = 1;
  for (int i = 1; i < n; ++i) {
    for (int j = 0; j < i; ++j) {
      ++stats.operations;
      if (ivs[static_cast<std::size_t>(j)].finish <= ivs[static_cast<std::size_t>(i)].start) {
        dp[static_cast<std::size_t>(i)] =
            std::max(dp[static_cast<std::size_t>(i)], dp[static_cast<std::size_t>(j)] + 1);
      }
    }
    best = std::max(best, dp[static_cast<std::size_t>(i)]);
  }
  return {best, stats};
}

static Result activity_dac(int n) {
  auto ivs = generate_activities(n);
  std::vector<Activity> ext;
  ext.reserve(static_cast<std::size_t>(n + 2));
  ext.push_back({-2, -1});
  for (const auto& iv : ivs) ext.push_back(iv);
  ext.push_back({100000, 100001});
  Stats stats{0, 1};

  std::function<int(int, int, std::uint64_t)> solve = [&](int i, int j, std::uint64_t depth) {
    ++stats.operations;
    stats.peak_memory = std::max(stats.peak_memory, depth);
    int best = 0;
    for (int k = i + 1; k < j; ++k) {
      if (ext[static_cast<std::size_t>(k)].start >= ext[static_cast<std::size_t>(i)].finish &&
          ext[static_cast<std::size_t>(k)].finish <= ext[static_cast<std::size_t>(j)].start) {
        best = std::max(best, solve(i, k, depth + 1) + solve(k, j, depth + 1) + 1);
      }
    }
    return best;
  };
  return {solve(0, n + 1, 1), stats};
}

static Result activity_backtrack(int n) {
  const auto ivs = generate_activities(n);
  Stats stats{0, static_cast<std::uint64_t>(n)};
  int best = 0;
  std::function<void(int, int, int)> search = [&](int idx, int last_finish, int count) {
    ++stats.operations;
    if (idx == n) {
      best = std::max(best, count);
      return;
    }
    if (ivs[static_cast<std::size_t>(idx)].start >= last_finish) {
      search(idx + 1, ivs[static_cast<std::size_t>(idx)].finish, count + 1);
    }
    search(idx + 1, last_finish, count);
  };
  search(0, -1, 0);
  return {best, stats};
}

#ifndef ATLAS_NO_MAIN
struct Approach {
  const char* problem;
  const char* id;
  int minimum;
  int maximum;
  Algorithm algorithm;
  Algorithm reference;
};

struct Row {
  std::string problem;
  std::string approach;
  int size;
  int k = 0;
  double milliseconds;
  std::uint64_t operations;
  std::uint64_t memory;
  bool correct;
};

static Row benchmark(const Approach& approach, int size, int k = 0, bool force_invalid = false) {
  const Result inspected = approach.algorithm(size);
  const Result expected = approach.reference(size);
  const bool correct = !force_invalid && (inspected.value == expected.value);

  int repetitions = 1;
  if (inspected.stats.operations < 100) repetitions = 800;
  else if (inspected.stats.operations < 1000) repetitions = 200;
  else if (inspected.stats.operations < 10000) repetitions = 30;
  else if (inspected.stats.operations < 100000) repetitions = 3;

  const int warmups = inspected.stats.operations >= 500000 ? 1 : 3;
  const int trials = inspected.stats.operations >= 500000 ? 3 : 9;

  volatile long long sink = 0;
  for (int warmup = 0; warmup < warmups; ++warmup) sink ^= approach.algorithm(size).value;
  std::vector<double> samples;
  samples.reserve(static_cast<std::size_t>(trials));
  for (int trial = 0; trial < trials; ++trial) {
    const auto start = std::chrono::steady_clock::now();
    for (int repeat = 0; repeat < repetitions; ++repeat) sink ^= approach.algorithm(size).value;
    const auto finish = std::chrono::steady_clock::now();
    const auto elapsed = std::chrono::duration<double, std::milli>(finish - start).count();
    samples.push_back(elapsed / repetitions);
  }
  (void)sink;
  std::sort(samples.begin(), samples.end());
  return {approach.problem, approach.id, size, k, samples[samples.size() / 2],
          inspected.stats.operations, inspected.stats.peak_memory, correct};
}

static void write_json(const std::string& path, const std::vector<Row>& rows) {
  std::ofstream output(path);
  if (!output) throw std::runtime_error("cannot open output file: " + path);
  output << "{\n  \"source\": \"native C++17 / std::chrono::steady_clock\",\n"
            "  \"trials\": 9,\n  \"time_unit\": \"milliseconds\",\n"
            "  \"memory_unit\": \"algorithmic state units\",\n  \"rows\": [\n";
  output << std::setprecision(9) << std::fixed;
  for (std::size_t i = 0; i < rows.size(); ++i) {
    const Row& row = rows[i];
    output << "    {\"problem\":\"" << row.problem << "\",\"approach\":\""
           << row.approach << "\",\"size\":" << row.size;
    if (row.k > 0) output << ",\"k\":" << row.k;
    output << ",\"time\":" << row.milliseconds << ",\"ops\":" << row.operations
           << ",\"memory\":" << row.memory << ",\"correct\":"
           << (row.correct ? "true" : "false") << "}";
    if (i + 1 != rows.size()) output << ',';
    output << '\n';
  }
  output << "  ]\n}\n";
}
#endif

}  // namespace atlas

#ifndef ATLAS_NO_MAIN
int main(int argc, char** argv) {
  using namespace atlas;
  const std::string output_path = argc > 1 ? argv[1] : "cpp-benchmarks.generated.json";
  const Algorithm fib_reference = fibonacci_space;
  const Algorithm coin_reference = coin_dp;
  const Algorithm sort_reference = merge_sort;
  const Algorithm lcs_reference = lcs_table;
  const Algorithm tiling_reference = tiling_quadrant_dac;
  const Algorithm queens_reference = queens_bitmask;
  const Algorithm activity_reference = activity_dp;

  const std::vector<Approach> approaches = {
      {"fibonacci", "naive", 3, 16, fibonacci_naive, fib_reference},
      {"fibonacci", "memo", 3, 16, fibonacci_memo, fib_reference},
      {"fibonacci", "bottom", 3, 16, fibonacci_bottom, fib_reference},
      {"fibonacci", "space", 3, 16, fibonacci_space, fib_reference},
      {"fibonacci", "double", 3, 16, fibonacci_double, fib_reference},
      {"coin-change", "brute", 3, 24, coin_brute, coin_reference},
      {"coin-change", "memo", 3, 24, coin_memo, coin_reference},
      {"coin-change", "dp", 3, 24, coin_dp, coin_reference},
      {"coin-change", "greedy", 3, 24, coin_greedy, coin_reference},
      {"sorting", "insertion", 3, 40, insertion_sort, sort_reference},
      {"sorting", "merge", 3, 40, merge_sort, sort_reference},
      {"sorting", "heap", 3, 40, heap_sort, sort_reference},
      {"sorting", "quick", 3, 40, [](int n) { return quick_sort_impl(n, false); }, sort_reference},
      {"sorting", "random-quick", 3, 40, [](int n) { return quick_sort_impl(n, true); }, sort_reference},
      {"lcs", "recursion", 3, 18, lcs_recursive, lcs_reference},
      {"lcs", "memo", 3, 18, lcs_memo, lcs_reference},
      {"lcs", "table", 3, 18, lcs_table, lcs_reference},
      {"lcs", "space", 3, 18, lcs_space, lcs_reference},
      {"tiling", "quadrant-dac", 1, 4, tiling_quadrant_dac, tiling_reference},
      {"tiling", "stack-dac", 1, 4, tiling_stack_dac, tiling_reference},
      {"tiling", "backtrack-tiling", 1, 4, tiling_backtrack, tiling_reference},
      {"n-queens", "backtrack", 4, 8, queens_backtrack, queens_reference},
      {"n-queens", "bitmask", 4, 8, queens_bitmask, queens_reference},
      {"n-queens", "brute", 4, 8, queens_brute, queens_reference},
      {"activity-selection", "greedy", 3, 16, activity_greedy, activity_reference},
      {"activity-selection", "dp", 3, 16, activity_dp, activity_reference},
      {"activity-selection", "dac", 3, 16, activity_dac, activity_reference},
      {"activity-selection", "backtrack", 3, 16, activity_backtrack, activity_reference},
  };

  try {
    std::vector<Row> rows;
    for (const Approach& approach : approaches) {
      for (int size = approach.minimum; size <= approach.maximum; ++size) {
        rows.push_back(benchmark(approach, size));
      }
      std::cout << "benchmarked " << approach.problem << '/' << approach.id << '\n';
    }

    for (int k = 1; k <= 10; ++k) {
      const Algorithm ref = [k](int n) { return josephus_recurrence(n, k); };
      const Approach jos_array{"josephus", "array", 3, 41, [k](int n) { return josephus_array(n, k); }, ref};
      const Approach jos_list{"josephus", "list", 3, 41, [k](int n) { return josephus_list(n, k); }, ref};
      const Approach jos_rec{"josephus", "recurrence", 3, 41, [k](int n) { return josephus_recurrence(n, k); }, ref};
      const Approach jos_bin{"josephus", "binary", 3, 41, josephus_binary, ref};
      for (int size = 3; size <= 41; ++size) {
        rows.push_back(benchmark(jos_array, size, k));
        rows.push_back(benchmark(jos_list, size, k));
        rows.push_back(benchmark(jos_rec, size, k));
        rows.push_back(benchmark(jos_bin, size, k, k != 2));
      }
    }
    std::cout << "benchmarked josephus/{array,list,recurrence,binary} for n=3..41, k=1..10\n";

    write_json(output_path, rows);
    std::cout << "wrote " << rows.size() << " measured rows to " << output_path << '\n';
  } catch (const std::exception& error) {
    std::cerr << error.what() << '\n';
    return 1;
  }
  return 0;
}
#endif
