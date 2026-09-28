from PIL import Image

base = "/Users/lyonzhao/Vibe/goodhabit/generated-images/icon/"
assets = "/Users/lyonzhao/Vibe/goodhabit/goodhabit/assets/"
files = {
    "main": base + "Flat_vector_mobile_app_icon__F_2026-09-18T05-51-56.png",
    "fg": base + "Flat_vector_Android_adaptive_i_2026-09-18T05-51-51.png",
    "bg": base + "Flat_vector_Android_adaptive_i_2026-09-18T05-51-53.png",
    "mono": base + "Flat_vector_Android_adaptive_i_2026-09-18T05-51-55.png",
}


def dewm(im):
    """用补丁框上边/左边像素做 transfinite 双线性插值，平滑重建水印区"""
    w, h = im.size
    x0, y0 = int(w * 0.80), int(h * 0.90)
    bw, bh = w - x0, h - y0
    px = im.load()
    T = [px[x, y0 - 1] for x in range(w)]
    L = [px[x0 - 1, y] for y in range(h)]
    C = px[x0 - 1, y0 - 1]
    for y in range(y0, h):
        t = (y - y0) / bh
        for x in range(x0, w):
            s = (x - x0) / bw
            d = (1 - t) + (1 - s) or 1.0
            c = [((1 - t) * T[x][i] + (1 - s) * L[y][i]) / d for i in range(3)]
            px[x, y] = tuple(int(max(0, min(255, v))) for v in c)
    return im


main = dewm(Image.open(files["main"]).convert("RGB"))
main.save(assets + "icon.png")
main.resize((48, 48), Image.LANCZOS).save(assets + "favicon.png")

dewm(Image.open(files["fg"]).convert("RGB")).resize((512, 512), Image.LANCZOS).save(
    assets + "android-icon-foreground.png"
)
dewm(Image.open(files["bg"]).convert("RGB")).resize((512, 512), Image.LANCZOS).save(
    assets + "android-icon-background.png"
)

mono = dewm(Image.open(files["mono"]).convert("RGB"))
alpha = mono.convert("L")
white = Image.new("L", alpha.size, 255)
m = Image.merge("RGBA", (white, white, white, alpha))
m.resize((432, 432), Image.LANCZOS).save(assets + "android-icon-monochrome.png")

# 校验：单色层叠到主题紫上
chk = Image.new("RGBA", m.size, (124, 92, 252, 255))
chk.alpha_composite(m)
chk.convert("RGB").save(base + "mono-check.png")
print("icons applied v2")
