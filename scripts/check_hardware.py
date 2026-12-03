#!/usr/bin/env python3
"""Universal compute hardware & runtime dependency check for OmniVoice Studio."""

import os
import platform
import subprocess
import sys


def _detect_cpu_brand() -> str:
    name = platform.processor() or "CPU"
    if os.name == "nt":
        try:
            import winreg

            key_path = r"HARDWARE\Description\System\CentralProcessor\0"
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, key_path) as key:
                reg_name, _ = winreg.QueryValueEx(key, "ProcessorNameString")
                if reg_name and reg_name.strip():
                    return reg_name.strip()
        except Exception:
            pass
    elif sys.platform == "darwin":
        try:
            out = subprocess.check_output(
                ["sysctl", "-n", "machdep.cpu.brand_string"],
                stderr=subprocess.DEVNULL,
                text=True,
            ).strip()
            if out:
                return out
        except Exception:
            pass
    elif os.path.isfile("/proc/cpuinfo"):
        try:
            with open("/proc/cpuinfo", "r", encoding="utf-8", errors="ignore") as f:
                for line in f:
                    if "model name" in line and ":" in line:
                        candidate = line.split(":", 1)[1].strip()
                        if candidate:
                            return candidate
        except Exception:
            pass
    return name


def main() -> int:
    import fastapi  # noqa: F401
    import gradio  # noqa: F401
    import torch
    import torchaudio  # noqa: F401
    import uvicorn  # noqa: F401
    from omnivoice import OmniVoice  # noqa: F401
    from omnivoice.utils.common import get_best_device

    dev = get_best_device()
    mem_info = ""

    if dev == "cuda":
        backend = "ROCm" if getattr(torch.version, "hip", None) else "CUDA"
        name = torch.cuda.get_device_name(0)
        try:
            _, total_b = torch.cuda.mem_get_info(0)
            if total_b > 0:
                mem_info = f" | VRAM: {total_b / (1024 ** 3):.1f} GB"
        except Exception:
            pass
        dtype_str = "float16"
    elif dev == "xpu":
        backend = "XPU"
        name = (
            torch.xpu.get_device_name(0)
            if hasattr(torch.xpu, "get_device_name")
            else "Intel Arc XPU"
        )
        try:
            props = (
                torch.xpu.get_device_properties(0)
                if hasattr(torch.xpu, "get_device_properties")
                else None
            )
            total_b = getattr(props, "total_memory", 0) if props is not None else 0
            if total_b > 0:
                mem_info = f" | VRAM: {total_b / (1024 ** 3):.1f} GB"
        except Exception:
            pass
        dtype_str = "float16"
    elif dev == "mps":
        backend = "MPS"
        name = "Apple Silicon"
        try:
            out = subprocess.check_output(
                ["sysctl", "-n", "machdep.cpu.brand_string"],
                stderr=subprocess.DEVNULL,
                text=True,
            ).strip()
            if out:
                name = out
        except Exception:
            pass
        mem_info = " | Unified Memory"
        try:
            mem_bytes = int(
                subprocess.check_output(
                    ["sysctl", "-n", "hw.memsize"],
                    stderr=subprocess.DEVNULL,
                    text=True,
                ).strip()
            )
            if mem_bytes > 0:
                mem_info = f" | Unified Memory: {mem_bytes / (1024 ** 3):.1f} GB"
        except Exception:
            pass
        dtype_str = "float16"
    else:
        backend = "CPU"
        name = _detect_cpu_brand()
        dtype_str = "float32"

    x = torch.ones(1, device=dev)
    result = float((x + x).item())
    if result != 2.0:
        raise RuntimeError(f"Compute check failed on {dev}: expected 2.0, got {result}")

    print(f"Hardware: {backend} ({dev}) - {name}{mem_info} | Precision: {dtype_str}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
