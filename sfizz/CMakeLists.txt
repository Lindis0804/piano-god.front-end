cmake_minimum_required(VERSION 3.10)
project(sfizz-webaudio)

set(SFIZZ_TESTS OFF CACHE BOOL "" FORCE)
set(SFIZZ_LV2 OFF CACHE BOOL "" FORCE)
set(SFIZZ_LV2_UI OFF CACHE BOOL "" FORCE)
set(SFIZZ_VST OFF CACHE BOOL "" FORCE)
set(SFIZZ_RENDER OFF CACHE BOOL "" FORCE)
set(SFIZZ_JACK OFF CACHE BOOL "" FORCE)
add_subdirectory(sfizz)

add_executable(sfizz-webaudio)
target_sources(sfizz-webaudio PRIVATE sfizz_webaudio.cpp)
target_link_libraries(sfizz-webaudio PRIVATE sfizz::sfizz)
set(SALAMANDER_LITE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/assets/salamander-lite")
set_target_properties(sfizz-webaudio PROPERTIES 
LINK_FLAGS "--bind -s ENVIRONMENT=web -s ALLOW_MEMORY_GROWTH=1 -s INITIAL_MEMORY=536870912 -s MAXIMUM_MEMORY=2147483648 -s STACK_SIZE=8388608 -s ASSERTIONS=0 -s STACK_OVERFLOW_CHECK=2 -s SINGLE_FILE=1 -s WASM=1 -s WASM_ASYNC_COMPILATION=0 -s EXPORTED_FUNCTIONS=\"['_malloc']\" -s EXPORT_ES6=1 --embed-file ${SALAMANDER_LITE_DIR}@/SalamanderLite"
    OUTPUT_NAME sfizz.wasm
)

    
