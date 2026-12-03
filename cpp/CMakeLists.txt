cmake_minimum_required(VERSION 3.16)
project(algorithm_atlas_benchmarks LANGUAGES CXX)

add_executable(algorithm_benchmarks src/benchmark.cpp)
target_compile_features(algorithm_benchmarks PRIVATE cxx_std_17)

if(MSVC)
  target_compile_options(algorithm_benchmarks PRIVATE /O2 /W4)
else()
  target_compile_options(algorithm_benchmarks PRIVATE -O3 -Wall -Wextra -Wpedantic)
endif()
