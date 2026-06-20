#!/usr/bin/env python3
"""批量生成紫微斗数装饰图"""
import subprocess, sys, time
from pathlib import Path

OUT = Path(__file__).parent.parent / "public" / "images"
# 需要 chatgpt2api_client.py，放在路径中或指定绝对路径
CLIENT = "chatgpt2api_client.py"

prompts = [
    # 1. 英雄区背景 - 星盘宇宙
    (
        "星盘宇宙",
        "A breathtaking vast cosmic scene with a giant glowing astrolabe/chart wheel floating in deep space, "
        "golden constellation lines connecting bright stars, swirling nebula in deep blue and purple tones, "
        "ethereal atmosphere, Chinese astrology mysticism, 8K resolution, cinematic lighting, "
        "ultra detailed, no text, no watermark"
    ),
    # 2. 紫微星特写
    (
        "紫微星",
        "A celestial scene showing the North Star (紫微星) shining brightly at the center of a cosmic wheel, "
        "surrounded by 14 smaller stars arranged in a circular pattern, golden light rays emanating outward, "
        "deep navy blue space background, traditional Chinese astronomical illustration style meets modern digital art, "
        "elegant, majestic, no text, 8K"
    ),
    # 3. 命盘装饰背景 - 淡雅风格
    (
        "命盘背景",
        "An abstract geometric background inspired by Chinese astrology charts, subtle gold grid lines forming a circular pattern, "
        "deep midnight blue gradient background, faint glowing nodes at intersection points, "
        "very subtle and elegant, suitable as a website background, dark mode aesthetic, "
        "minimalist, no text, no watermark, low contrast"
    ),
]

for name, prompt in prompts:
    out = OUT / f"deco-{name}.png"
    print(f"\n🎨 生成 [{name}] ...")
    r = subprocess.run(
        ["python", CLIENT, "--prompt", prompt, "--output", str(out)],
        capture_output=True, text=True, timeout=300
    )
    print(r.stdout.strip()[-200:] if r.stdout else "")
    if r.returncode != 0:
        print(f"❌ 失败: {r.stderr.strip()[-300:]}")
    else:
        size = out.stat().st_size / 1024
        print(f"✅ {name}: {size:.0f} KB")
    time.sleep(3)  # 避免频率限制
