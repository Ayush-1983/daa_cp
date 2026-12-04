#include <cstdlib>
#include <iostream>
#include <sstream>
#include <string>

#define ATLAS_NO_MAIN
#include "benchmark.cpp"

namespace {

int g_failures = 0;
int g_assertions = 0;

void check(bool condition, const std::string& label, const std::string& detail = "") {
  ++g_assertions;
  if (condition) return;
  ++g_failures;
  std::cerr << "FAIL: " << label;
  if (!detail.empty()) std::cerr << " (" << detail << ")";
  std::cerr << '\n';
}

template <typename T, typename U>
void check_eq(const T& actual, const U& expected, const std::string& label) {
  std::ostringstream oss;
  oss << "actual=" << actual << ", expected=" << expected;
  check(actual == expected, label, oss.str());
}

void test_fibonacci() {
  check_eq(atlas::fibonacci_space(0).value, 0LL, "fib(0) == 0");
  check_eq(atlas::fibonacci_space(1).value, 1LL, "fib(1) == 1");
  check_eq(atlas::fibonacci_space(10).value, 55LL, "fib(10) == 55");
  check_eq(atlas::fibonacci_space(16).value, 987LL, "fib(16) == 987");

  for (int n = 3; n <= 16; ++n) {
    const long long expected = atlas::fibonacci_space(n).value;
    check_eq(atlas::fibonacci_naive(n).value, expected, "fib naive n=" + std::to_string(n));
    check_eq(atlas::fibonacci_memo(n).value, expected, "fib memo n=" + std::to_string(n));
    check_eq(atlas::fibonacci_bottom(n).value, expected, "fib bottom n=" + std::to_string(n));
    check_eq(atlas::fibonacci_double(n).value, expected, "fib double n=" + std::to_string(n));
  }

  // Fast doubling should use strictly fewer operations than linear rolling pair at n = 16.
  check(atlas::fibonacci_double(16).stats.operations < atlas::fibonacci_space(16).stats.operations,
        "fib double ops < space ops at n=16");
}

void test_josephus() {
  // 0-based survivor for Jotapata historical siege (n=41, k=3): 30 (1-based #31).
  check_eq(atlas::josephus_recurrence(41, 3).value, 30LL, "josephus(41, 3) 0-based == 30");
  check_eq(atlas::josephus_array(41, 3).value, 30LL, "josephus array(41, 3) == 30");
  check_eq(atlas::josephus_list(41, 3).value, 30LL, "josephus list(41, 3) == 30");

  for (int k = 1; k <= 10; ++k) {
    for (int n = 3; n <= 20; ++n) {
      const long long expected = atlas::josephus_recurrence(n, k).value;
      check_eq(atlas::josephus_array(n, k).value, expected,
               "josephus array n=" + std::to_string(n) + " k=" + std::to_string(k));
      check_eq(atlas::josephus_list(n, k).value, expected,
               "josephus list n=" + std::to_string(n) + " k=" + std::to_string(k));
      if (k == 2) {
        check_eq(atlas::josephus_binary(n).value, expected,
                 "josephus binary k=2 n=" + std::to_string(n));
      }
    }
  }

  check_eq(atlas::josephus_binary(16).stats.operations, 1ULL, "josephus binary O(1) ops");
}

void test_coin_change() {
  check_eq(atlas::coin_dp(6).value, 2LL, "coin dp(6) == 2 ({3,3})");
  check_eq(atlas::coin_greedy(6).value, 3LL, "coin greedy(6) == 3 ({4,1,1}, suboptimal)");

  for (int amount = 3; amount <= 20; ++amount) {
    const long long expected = atlas::coin_dp(amount).value;
    check_eq(atlas::coin_brute(amount).value, expected, "coin brute amount=" + std::to_string(amount));
    check_eq(atlas::coin_memo(amount).value, expected, "coin memo amount=" + std::to_string(amount));
    check(atlas::coin_greedy(amount).value == expected ? (amount % 4 != 2) : (amount % 4 == 2),
          "coin greedy fails iff amount % 4 == 2 at amount=" + std::to_string(amount));
  }
}

void test_sorting() {
  for (int n = 3; n <= 40; ++n) {
    const long long expected = atlas::merge_sort(n).value;
    check_eq(atlas::insertion_sort(n).value, expected, "insertion sort n=" + std::to_string(n));
    check_eq(atlas::heap_sort(n).value, expected, "heap sort n=" + std::to_string(n));
    check_eq(atlas::quick_sort_impl(n, false).value, expected, "quick sort n=" + std::to_string(n));
    check_eq(atlas::quick_sort_impl(n, true).value, expected,
             "randomized quick sort n=" + std::to_string(n));
  }

  check_eq(atlas::heap_sort(40).stats.peak_memory, 1ULL, "heap sort uses O(1) auxiliary memory");
  check_eq(atlas::merge_sort(40).stats.peak_memory, 40ULL, "merge sort uses O(n) buffer memory");
}

void test_lcs() {
  for (int n = 3; n <= 14; ++n) {
    const long long expected = atlas::lcs_table(n).value;
    check_eq(atlas::lcs_recursive(n).value, expected, "lcs recursive n=" + std::to_string(n));
    check_eq(atlas::lcs_memo(n).value, expected, "lcs memo n=" + std::to_string(n));
    check_eq(atlas::lcs_space(n).value, expected, "lcs space n=" + std::to_string(n));
  }
  for (int n = 15; n <= 18; ++n) {
    const long long expected = atlas::lcs_table(n).value;
    check_eq(atlas::lcs_memo(n).value, expected, "lcs memo n=" + std::to_string(n));
    check_eq(atlas::lcs_space(n).value, expected, "lcs space n=" + std::to_string(n));
  }
}

void test_tiling() {
  const long long expected_tiles[] = {0, 1, 5, 21, 85};
  for (int n = 1; n <= 3; ++n) {
    check_eq(atlas::tiling_quadrant_dac(n).value, expected_tiles[n],
             "tiling quadrant-dac n=" + std::to_string(n));
    check_eq(atlas::tiling_stack_dac(n).value, expected_tiles[n],
             "tiling stack-dac n=" + std::to_string(n));
    check_eq(atlas::tiling_backtrack(n).value, expected_tiles[n],
             "tiling backtrack n=" + std::to_string(n));
  }
  check_eq(atlas::tiling_quadrant_dac(4).value, expected_tiles[4], "tiling quadrant-dac n=4");
  check_eq(atlas::tiling_stack_dac(4).value, expected_tiles[4], "tiling stack-dac n=4");
}

void test_n_queens() {
  const long long expected_counts[] = {0, 1, 0, 0, 2, 10, 4, 40, 92};
  for (int n = 4; n <= 6; ++n) {
    check_eq(atlas::queens_bitmask(n).value, expected_counts[n], "queens bitmask n=" + std::to_string(n));
    check_eq(atlas::queens_backtrack(n).value, expected_counts[n], "queens backtrack n=" + std::to_string(n));
    check_eq(atlas::queens_brute(n).value, expected_counts[n], "queens brute n=" + std::to_string(n));
  }
  for (int n = 7; n <= 8; ++n) {
    check_eq(atlas::queens_bitmask(n).value, expected_counts[n], "queens bitmask n=" + std::to_string(n));
    check_eq(atlas::queens_backtrack(n).value, expected_counts[n], "queens backtrack n=" + std::to_string(n));
  }
  check(atlas::queens_bitmask(6).stats.operations < atlas::queens_brute(6).stats.operations,
        "queens bitmask prunes search below brute-force at n=6");
}

void test_activity_selection() {
  for (int n = 3; n <= 16; ++n) {
    const long long expected = atlas::activity_dp(n).value;
    check_eq(atlas::activity_greedy(n).value, expected, "activity greedy n=" + std::to_string(n));
    check_eq(atlas::activity_dac(n).value, expected, "activity dac n=" + std::to_string(n));
    check_eq(atlas::activity_backtrack(n).value, expected, "activity backtrack n=" + std::to_string(n));
  }
}

}  // namespace

int main() {
  test_fibonacci();
  test_josephus();
  test_coin_change();
  test_sorting();
  test_lcs();
  test_tiling();
  test_n_queens();
  test_activity_selection();

  if (g_failures > 0) {
    std::cerr << g_failures << " assertion(s) failed out of " << g_assertions << '\n';
    return 1;
  }
  std::cout << "All " << g_assertions << " C++ assertions passed across 32 approaches.\n";
  return 0;
}
