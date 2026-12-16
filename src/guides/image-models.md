---
name: image-models
description: What each create_image model accepts, what it costs, and what it is asked for when an argument is left out.
---

# Image models

Each model accepts only part of `create_image`'s arguments. A request a model
cannot honour is refused before anything is paid for, and the refusal says what
would let it through.

| Model                                               | Formats                     | Resolutions              | Also takes                                          |
| --------------------------------------------------- | --------------------------- | ------------------------ | --------------------------------------------------- |
| `openai/gpt-image-2.6-flare` (default), `-sunburst` | `jpg`, `png`, `webp`, `gif` | `1K` to `4K`; a gif `1K` | `size`, `quality`, transparent, `thinking`, frames  |
| `openai/gpt-image-2.5-flare`, `-sunburst`           | `jpg`, `png`, `webp`        | `1K` to `4K`             | `size`, `quality`, transparent                      |
| `google/nano-banana-3`                              | `jpg`, `png`                | `1K` to `8K`             | `1:4`, `4:1`, `1:8`, `8:1`, transparent, `thinking` |
| `google/nano-banana-pro`                            | `jpg`, `png`, `webp`        | `1K` to `4K`             | —                                                   |
| `google/nano-banana-2`, `google/nano-banana-2.1`    | `jpg`, `png`                | `1K` to `4K`             | —                                                   |
| `google/nano-banana-2-lite`                         | `jpg`, `png`                | `1K`                     | —                                                   |

Every model draws `1:1`, `3:2`, `2:3`, `3:4`, `4:3`, `4:5`, `5:4`, `9:16`,
`16:9` and `21:9`. A transparent background is never stored as `jpg`.

## Cost

Every model is charged by the token. These are reported prices for one image at
`1K`, `1:1` and `low`, not measured here; the account's own figures are on the
Cloudflare dashboard.

| Model                        | One image |
| ---------------------------- | --------- |
| `openai/gpt-image-2.5-flare` | ~$0.006   |
| `openai/gpt-image-2.6-flare` | ~$0.025   |
| `google/nano-banana-2.1`     | ~$0.034   |

Of the nano banana models, `google/nano-banana-pro` costs the most per token,
then `google/nano-banana-2`, then the rest alike. Of each GPT Image pair, flare
is the faster and sunburst the more capable.

## Defaults

Each argument left out is filled the same way every time, so the same call
answers alike twice.

| Argument            | Left out                                             |
| ------------------- | ---------------------------------------------------- |
| `model`             | `openai/gpt-image-2.6-flare`                         |
| `resolution`        | `1K`                                                 |
| `aspect_ratio`      | `1:1` for GPT Image; the model's own for nano banana |
| `quality`           | `low`, for GPT Image                                 |
| `thinking`          | `high` for GPT Image 2.6; `medium` for nano banana 3 |
| `frame_count`       | `9`, for a gif                                       |
| `frame_duration_ms` | `200`, for a gif                                     |

## Sizes

A resolution is about the same number of pixels whichever model draws it. A GPT
Image model stops at the area of 3840x2160.

| Resolution | GPT Image at `1:1` | nano banana at `1:1` |
| ---------- | ------------------ | -------------------- |
| `1K`       | 1024x1024          | 1024x1024            |
| `2K`       | 2048x2048          | 2048x2048            |
| `4K`       | 2880x2880          | 4096x4096            |
| `8K`       | —                  | 8192x8192, NB3 alone |

A GPT Image model can instead be named an exact `size`, such as `1920x1088`. It
replaces both `aspect_ratio` and `resolution`, and naming it beside either is
refused.

| Limit on `size` | Value                          |
| --------------- | ------------------------------ |
| Each edge       | a multiple of 16, at most 3840 |
| Shape           | 1:3 to 3:1                     |
| Pixels          | 655,360 to 8,294,400           |

## Animated gifs

Only the GPT Image 2.6 models draw a gif, at 512x512, a size the model chooses.

| Argument               | For a gif                       |
| ---------------------- | ------------------------------- |
| `format`               | `gif`                           |
| `aspect_ratio`, `size` | none                            |
| `resolution`           | `1K` or none                    |
| `frame_count`          | 2 to 16; still images refuse    |
| `frame_duration_ms`    | 20 or more; still images refuse |
