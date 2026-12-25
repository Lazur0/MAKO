# Set the ZIG environment variable to the Zig 0.17.1 executable.
set(CMAKE_SYSTEM_NAME Linux)
set(CMAKE_SYSTEM_PROCESSOR x86_64)
set(CMAKE_C_COMPILER "$ENV{ZIG}" cc -target x86_64-linux-gnu.2.34)
set(CMAKE_CXX_COMPILER "$ENV{ZIG}" c++ -target x86_64-linux-gnu.2.34)
# Small wrapper scripts that run "zig ar" and "zig ranlib".
set(CMAKE_AR "$ENV{ZIG_AR}")
set(CMAKE_RANLIB "$ENV{ZIG_RANLIB}")
set(CMAKE_C_FLAGS_INIT "-fno-sanitize=undefined")
set(CMAKE_CXX_FLAGS_INIT "-fno-sanitize=undefined")
set(CMAKE_FIND_ROOT_PATH_MODE_LIBRARY ONLY)
set(CMAKE_FIND_ROOT_PATH_MODE_INCLUDE ONLY)
