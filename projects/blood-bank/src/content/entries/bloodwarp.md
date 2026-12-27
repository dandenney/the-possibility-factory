---
title: "BloodWarp"
specimen: "BB-019"
creator: "Sendil N"
creatorUrl: "https://github.com/sendilkumarn"
repo: "https://github.com/sendilkumarn/blood-warp"
xPost: "https://x.com/sendilkumarn/status/2137184784317325727"
category: "Simulations"
status: "Experimental"
featured: false
addedAt: "2026-12-27"
bloodVersion: "0.0.25"
metric: "33 tests · 6 end-to-end demos"
summary: "Experimental differentiable-physics library with particles, cloth, finite elements, reverse-mode autodiff, spatial data structures, sparse solvers, and GPU kernel generation."
demonstrates: "Blood implementing differentiable simulation, SIMD CPU kernels, reverse-mode adjoint synthesis, and source generation for Metal, CUDA, and Blood, with an executable Metal correctness check."
tags:
  - "physics"
  - "autodiff"
  - "metal"
  - "simd"
---

BloodWarp is a clean-room research project inspired by NVIDIA Warp. Its Blood runtime covers CPU simulation, finite-element assembly, sparse solvers, spatial queries, reverse-mode differentiation, and a small kernel IR that emits forward and adjoint code.

The GPU boundary is explicit: a Swift host compiles and dispatches generated Metal kernels, while CUDA currently stops at source generation. The repository includes 33 unit and integration tests, six runnable demos, a finite-difference gradient check, and side-by-side CPU benchmark scripts that also disclose workloads where NVIDIA Warp remains faster.
