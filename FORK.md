# Unofficial MAKO fork: tabs and 6x

This is an unofficial, experimental fork of [MAKO](https://github.com/eugeniosegala/MAKO) by Eugenio Segala, based on `plugin-v5.9.0`. It is not affiliated with or supported by MAKO or decky-lsfg-vk; please report problems with it here only. The changes were made in December 2026 and are licensed under GPL-3.0-or-later like the original.

Main changes: a tabbed Decky panel adapted from [decky-lsfg-vk](https://github.com/xXJSONDeruloXx/decky-lsfg-vk), automatic saving with one profile per game, up to 6x frame generation, and more settings that apply while a game runs. `git diff plugin-v5.9.0` shows all of them.

## Building the release

**Panel** (`plugin/`): install the dependencies with pnpm, then run `node scripts/build-frontend.mjs`.

**Renderer** (`engine/`): the release libraries were cross-compiled with Zig 0.17.1, CMake 4.5.2 and Ninja. Use the Vulkan-Headers and SPIRV-Tools revisions that the original build pins, and set `ZIG`, `ZIG_AR` and `ZIG_RANLIB` as described in `fork-build/linux64.cmake`.

```sh
cmake -S engine -B build64 -G Ninja \
  -DCMAKE_TOOLCHAIN_FILE="$PWD/fork-build/linux64.cmake" \
  -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTING=OFF \
  -DMAKO_BUILD_VK_LAYER=ON -DMAKO_BUILD_CLI=ON -DMAKO_BUILD_UI=OFF \
  -DMAKO_REQUIRE_NATIVE_PACKAGE_HEADERS=ON \
  -DMAKO_VULKAN_HEADERS_INCLUDE_DIR=/path/to/Vulkan-Headers/include \
  -DMAKO_LSFG_FP16_TOOLS_SOURCE=/path/to/SPIRV-Tools \
  -DMAKO_EXPORTS_VERSION_SCRIPT=ON \
  -DCMAKE_SHARED_LINKER_FLAGS="-Wl,--version-script=$PWD/fork-build/exports.map -s" \
  -DCMAKE_EXE_LINKER_FLAGS=-s \
  -DCMAKE_INSTALL_PREFIX=/opt/mako -DCMAKE_INSTALL_BINDIR=bin -DCMAKE_INSTALL_LIBDIR=lib
ninja -C build64
```

For the 32-bit libraries use `linux32.cmake`, `-DMAKO_BUILD_CLI=OFF` and `-DCMAKE_INSTALL_LIBDIR=lib32`.

**Package:** the release ZIP is the official MAKO Decky 5.9.0 package with the rebuilt panel, the changed Python files, and the rebuilt `libmako-render.so`, `libmako-render-scaling.so` (64 and 32 bit), `mako-cli` and `mako-vrr-lease` in its Renderer archive, whose manifest and checksums are updated. Everything else, including the Flatpak extensions and the MAKO FG program and model, is unchanged from the official package.
