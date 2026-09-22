# Jerusalem 3D Phase 1 Optimization Report

## Summary

| Asset | Total size | Texture total | scene.bin | Triangles | Meshes | Materials | Textures |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original `client/public/models/jerusalem-old-city/` | 376.72 MB | 334.34 MB | 42.34 MB | 857,722 | 25 | 15 | 15 |
| Optimized `client/public/models/jerusalem-old-city-optimized/` | 90.68 MB | 48.30 MB | 42.34 MB | 857,722 | 25 | 15 | 15 |

Size reduction: 286.04 MB, 75.93%.

## Local Timing

| Asset | Local HTTP asset download | BVH build |
| --- | ---: | ---: |
| Original | 2.74 s | 986.8 ms |
| Optimized | 0.71 s | 1093.1 ms |

First rendered frame timing was not measured because this environment has no browser automation available.

## Textures

| Texture | Original | Optimized |
| --- | ---: | ---: |
| `default_tex0_baseColor.jpeg` | 8192x8192, 23.98 MB | 4096x4096, 3.51 MB |
| `default_tex1_baseColor.jpeg` | 8192x8192, 24.69 MB | 4096x4096, 3.61 MB |
| `default_tex2_baseColor.jpeg` | 8192x8192, 24.36 MB | 4096x4096, 3.57 MB |
| `default_tex3_baseColor.jpeg` | 8192x8192, 24.12 MB | 4096x4096, 3.55 MB |
| `default_tex4_baseColor.jpeg` | 8192x8192, 24.10 MB | 4096x4096, 3.53 MB |
| `default_tex5_baseColor.jpeg` | 8192x8192, 23.85 MB | 4096x4096, 3.49 MB |
| `default_tex6_baseColor.jpeg` | 8192x8192, 23.33 MB | 4096x4096, 3.41 MB |
| `default_tex7_baseColor.jpeg` | 8192x8192, 23.04 MB | 4096x4096, 3.35 MB |
| `default_tex8_baseColor.jpeg` | 8192x8192, 22.93 MB | 4096x4096, 3.33 MB |
| `default_tex9_baseColor.jpeg` | 8192x8192, 21.78 MB | 4096x4096, 3.15 MB |
| `default_tex10_baseColor.jpeg` | 8192x8192, 20.91 MB | 4096x4096, 3.00 MB |
| `default_tex11_baseColor.jpeg` | 8192x8192, 19.23 MB | 4096x4096, 2.71 MB |
| `default_tex12_baseColor.jpeg` | 8192x8192, 18.57 MB | 4096x4096, 2.59 MB |
| `default_tex13_baseColor.jpeg` | 8192x8192, 19.69 MB | 4096x4096, 2.74 MB |
| `default_tex14_baseColor.jpeg` | 8192x8192, 19.75 MB | 4096x4096, 2.75 MB |

Geometry was not changed. Texture filenames and glTF references were kept unchanged.
