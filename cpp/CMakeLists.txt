cmake_minimum_required(VERSION 3.16)
project(algorithm_atlas_benchmarks LANGUAGES CXX)

add_executable(algorithm_benchmarks src/benchmark.cpp)
target_compile_features(algorithm_benchmarks PRIVATE cxx_std_17)

add_executable(algorithm_tests src/test.cpp)
target_compile_features(algorithm_tests PRIVATE cxx_std_17)
target_include_directories(algorithm_tests PRIVATE src)

if(MSVC)
  target_compile_options(algorithm_benchmarks PRIVATE /O2 /W4)
  target_compile_options(algorithm_tests PRIVATE /O2 /W4)
else()
  target_compile_options(algorithm_benchmarks PRIVATE -O3 -Wall -Wextra -Wpedantic)
  target_compile_options(algorithm_tests PRIVATE -O3 -Wall -Wextra -Wpedantic)
endif()

enable_testing()
add_test(NAME algorithm_tests COMMAND algorithm_tests)
