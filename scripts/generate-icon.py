#!/usr/bin/env python3
"""
Generates crisp motorsport-themed PNG (512x512) and multi-size Windows ICO (16, 32, 48, 64, 128, 256)
assets in build/ without requiring third-party Python imaging packages.
"""

import os
import struct
import zlib
import math

BUILD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "build")


def encode_png_rgba(width: int, height: int, rgba_bytes: bytes) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw_rows = bytearray()
    stride = width * 4
    for y in range(height):
        raw_rows.append(0)  # Filter type 0 (None)
        raw_rows.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), level=9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def blend_pixel(buf: bytearray, idx: int, r: int, g: int, b: int, a: float) -> None:
    if a <= 0.0:
        return
    if a >= 1.0:
        buf[idx] = r
        buf[idx + 1] = g
        buf[idx + 2] = b
        buf[idx + 3] = 255
        return
    inv = 1.0 - a
    oa = buf[idx + 3] / 255.0
    out_a = a + oa * inv
    if out_a <= 1e-6:
        return
    buf[idx] = int((r * a + buf[idx] * oa * inv) / out_a)
    buf[idx + 1] = int((g * a + buf[idx + 1] * oa * inv) / out_a)
    buf[idx + 2] = int((b * a + buf[idx + 2] * oa * inv) / out_a)
    buf[idx + 3] = int(min(255, out_a * 255))


def render_icon(size: int) -> bytes:
    buf = bytearray(size * size * 4)
    cx = size * 0.5
    cy = size * 0.5
    half = size * 0.5

    # Supersampled 2x2 anti-aliased procedural badge:
    # Dark carbon rounded square + Gold telemetry rim + Crimson apex racing V-chevron
    corner_r = size * 0.22
    pad = size * 0.05
    inner_half = half - pad

    for py in range(size):
        for px in range(size):
            idx = (py * size + px) * 4
            # Rounded box signed distance at pixel center
            dx = abs(px + 0.5 - cx) - (inner_half - corner_r)
            dy = abs(py + 0.5 - cy) - (inner_half - corner_r)
            dist = math.hypot(max(dx, 0.0), max(dy, 0.0)) + min(max(dx, dy), 0.0) - corner_r

            if dist > 1.2:
                continue

            edge_alpha = max(0.0, min(1.0, 1.0 - dist / 1.4))

            # Subtle diagonal carbon weave background
            nx = (px + 0.5) / size
            ny = (py + 0.5) / size
            weave = 8 if ((px // max(1, size // 32) + py // max(1, size // 32)) % 2 == 0) else 0
            r = 12 + weave
            g = 16 + weave
            b = 26 + weave

            # Radial amber spotlight glow
            glow = max(0.0, 1.0 - math.hypot(nx - 0.5, ny - 0.42) * 1.45)
            r = min(255, int(r + glow * 26))
            g = min(255, int(g + glow * 16))
            b = min(255, int(b + glow * 6))

            buf[idx] = r
            buf[idx + 1] = g
            buf[idx + 2] = b
            buf[idx + 3] = int(255 * edge_alpha)

            # Gold outer border ring
            rim_thickness = max(2.0, size * 0.042)
            if -rim_thickness <= dist <= 0.4:
                rim_a = edge_alpha * (1.0 if dist > -rim_thickness + 1.2 else max(0.0, (dist + rim_thickness) / 1.2))
                blend_pixel(buf, idx, 245, 183, 0, rim_a)

            # Crimson left-to-center racing stripe
            stripe_dist = abs((nx - 0.5) * 0.8 + (ny - 0.5) * 0.6)
            if dist < -rim_thickness * 0.6 and stripe_dist < 0.095:
                blend_pixel(buf, idx, 225, 29, 72, 0.92 * edge_alpha)

            # Stylized Gold Speed Shield / Apex Nosecone emblem in center
            ax = abs(nx - 0.5)
            in_top_wing = (0.24 <= ny <= 0.44) and (ax <= 0.28 - (ny - 0.24) * 0.5) and (ax >= 0.08 - (ny - 0.24) * 0.1)
            in_core_arrow = (0.22 <= ny <= 0.78) and (ax <= max(0.0, 0.14 * (1.0 - abs(ny - 0.46) * 1.45)))
            in_gold_chevrons = (0.50 <= ny <= 0.74) and (abs(ax - (0.76 - ny) * 0.75) < 0.055)

            if in_core_arrow:
                blend_pixel(buf, idx, 250, 250, 252, edge_alpha)
            elif in_top_wing or in_gold_chevrons:
                blend_pixel(buf, idx, 245, 183, 0, edge_alpha)

    return bytes(buf)


def build_ico(png_blobs: list[tuple[int, bytes]]) -> bytes:
    count = len(png_blobs)
    header = struct.pack("<HHH", 0, 1, count)
    offset = 6 + 16 * count
    entries = bytearray()
    payload = bytearray()

    for size, png_data in png_blobs:
        dim = 0 if size >= 256 else size
        entry = struct.pack(
            "<BBBBHHII",
            dim,
            dim,
            0,
            0,
            1,
            32,
            len(png_data),
            offset,
        )
        entries.extend(entry)
        payload.extend(png_data)
        offset += len(png_data)

    return header + bytes(entries) + bytes(payload)


def main() -> None:
    os.makedirs(BUILD_DIR, exist_ok=True)

    # 512x512 master PNG icon for Linux/Electron/macOS/web packaging
    rgba_512 = render_icon(512)
    png_512 = encode_png_rgba(512, 512, rgba_512)
    png_path = os.path.join(BUILD_DIR, "icon.png")
    with open(png_path, "wb") as f:
        f.write(png_512)

    # Multi-size Windows ICO (16, 32, 48, 64, 128, 256)
    ico_sizes = [16, 32, 48, 64, 128, 256]
    png_entries = []
    for sz in ico_sizes:
        rgba = render_icon(sz)
        png_entries.append((sz, encode_png_rgba(sz, sz, rgba)))

    ico_bytes = build_ico(png_entries)
    ico_path = os.path.join(BUILD_DIR, "icon.ico")
    with open(ico_path, "wb") as f:
        f.write(ico_bytes)

    print(f"Generated {png_path} ({len(png_512)} bytes) and {ico_path} ({len(ico_bytes)} bytes)")


if __name__ == "__main__":
    main()
