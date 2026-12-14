# Retained screens and native memory

Use a representative physical device, fixed release or profiling build and constant image set. Track active screens and lifecycle events. A navigation stack can intentionally retain a previous screen.

On Android record a Memory Profiler timeline over repeated push/pop and inspect surviving activities, views, decoded bitmaps and JNI owners. On iOS mark Allocations generations around presentation/dismissal, inspect persistent instances and use Memory Graph for unexpected strong references. Compare the JS heap separately with [native diagnosis](../../react-native-performance/references/native-diagnosis.md).

Calculate a decoded-buffer estimate as width × height × bytes per pixel only when pixel format is known. Multiple copies, stride, resolution variants and GPU textures change actual cost. Verify by changing the requested decode size in a test build, checking sharpness and memory pressure. Check foreground/background, low-memory recovery, reused cells and a subsequent open. Include energy and frame trade-offs.
