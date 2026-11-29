# webgl-bg

A slow duotone photo slideshow for backgrounds. Each image holds, then dissolves into the next, drawn in two colours by a tiny WebGL shader. One script, no dependencies. The demo is at `studies/webgl-bg.html`.

## Use

```html
<div class="your-section" data-webgl-bg
     data-images="webgl-bg/img/01.jpg, webgl-bg/img/02.jpg, webgl-bg/img/03.jpg">
  <img src="webgl-bg/img/fallback.jpg" alt="">
</div>
<script src="webgl-bg/webgl-bg.js" defer></script>
```

- The element needs a height. The canvas fills it, cropping images to cover it.
- Content on top needs `position: relative; z-index: 1` (or higher).
- The script injects a few lines of CSS for `[data-webgl-bg]`. Page CSS can override them.
- The `<img>` is optional. It shows until the first frame is drawn, and stays if WebGL isn't available. Use `alt=""` because the background is decorative.
- For elements added later, call `WebGLBg.init(element)`.

## Options

| Attribute | Default | Notes |
|---|---|---|
| `data-images` | required | Comma-separated URLs, shown in order, looping |
| `data-colors` | `#3FC2CD,#7DE050` | Shadow colour, highlight colour |
| `data-hold` | `8` | Seconds each image holds |
| `data-fade` | `4` | Seconds of each dissolve |
| `data-soft` | `0.08` | Contrast softening (0 = none) |

## Images

The images in `img/` are, in order:

| File | Image | Source |
|---|---|---|
| 01 | Danionella lens of the eye | `assets/danionella_lens_of_eye-poster.jpg` |
| 02 | People and AI | `assets/ai_people-poster.jpg` |
| 03 | Cell infected with coronavirus | `assets/cell_infected_with_coronavirus_715.jpg` |
| 04 | Coronavirus (CDC) | `assets/main_image_cdc_coronavirus_image.png` |
| 05 | Fly brain neurons | `assets/tools_fly_brain_neurons-poster.jpg` |
| 06 | Campus aerial | `assets/careers/campus-aerial.webp` |
| 07 | Tweezers | `assets/careers/tweezers.webp` |
| 08 | Connectome | `assets/stories/thumb-connectome.webp` |
| 09 | Janelia entrance | `assets/stories/janelia_111025_r5_2j2a6753_2.webp` |

`fallback.jpg` is image 01, pre-tinted with the same colours.

Each image is prepared once, ahead of time, so the browser does as little as possible. The steps are:

1. Convert to greyscale.
2. Stretch the levels so the darkest 2% is black and the brightest 2% is white.
3. Resize to at most 1280px wide.
4. Save as a progressive JPEG, quality 76.

Any image works without this preparation, but the duotone looks flat unless the levels are stretched. To prepare a new image with Python and Pillow:

```python
from PIL import Image
import numpy as np
im = Image.open("photo.jpg").convert("L")
if im.width > 1280: im = im.resize((1280, round(im.height * 1280 / im.width)), Image.LANCZOS)
a = np.asarray(im, np.float32); lo, hi = np.percentile(a, 2), np.percentile(a, 98)
Image.fromarray(np.clip((a - lo) / (hi - lo) * 255, 0, 255).astype(np.uint8)).save(
    "img/10.jpg", quality=76, optimize=True, progressive=True)
```

## Performance and compatibility

- **Browsers:** WebGL 1 with medium shader precision works in all current browsers, including iOS Safari and older Android phones.
- **Loading:** images load lazily, the current one and the next. Only two textures are on the GPU at any time.
- **Drawing:** it draws only during dissolves. While an image holds, it sleeps until the next dissolve. It pauses while off-screen (IntersectionObserver) and while the tab is hidden, and the timeline resumes where it left off.
- **Resolution:** the canvas follows the element's size (ResizeObserver), at most 1.5× pixel density on touch devices and 2× elsewhere.
- **Recovery:** if the WebGL context is lost, the fallback image shows, and the slideshow rebuilds itself when the context is restored.
- **Reduced motion:** `prefers-reduced-motion` turns the dissolves into plain cuts.
