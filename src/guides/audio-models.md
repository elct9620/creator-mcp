---
name: audio-models
description: What each create_audio model accepts, which voices it speaks with, and what it costs.
---

# Audio models

Each model accepts only part of `create_audio`'s arguments. A request a model
cannot honour is refused before anything is paid for, and the refusal says what
would let it through.

| Model                 | Voice                            | Formats                             | Speed          |
| --------------------- | -------------------------------- | ----------------------------------- | -------------- |
| `openai/tts-1`        | one of its six; optional         | `mp3`, `opus`, `wav`, `aac`, `flac` | `0.25` to `4`  |
| The ElevenLabs models | an ElevenLabs voice ID; required | `mp3`, `opus`                       | `0.7` to `1.2` |
| The Gemini models     | one of their 30; optional        | `wav`                               | none           |

The ElevenLabs models are `elevenlabs/eleven-v3`,
`elevenlabs/eleven-multilingual-v2`, `elevenlabs/eleven-turbo-v2-5` and
`elevenlabs/eleven-flash-v2-5`. The Gemini models are
`google/gemini-3.8-flash-tts` and `google/gemini-3.8-flash-lite-tts`. They hand
their audio over in the answer, so they are offered only where the deployment
keeps copies.

## Voices

A Gemini model given no voice speaks with a different one on every call. How
to steer it further is in the `gemini-tts` guide.

```
openai/tts-1       alloy echo fable onyx nova shimmer

The Gemini models  Zephyr Puck Charon Kore Fenrir Leda Orus Aoede Callirrhoe
                   Autonoe Enceladus Iapetus Umbriel Algieba Despina Erinome
                   Algenib Rasalgethi Laomedeia Achernar Alnilam Schedar Gacrux
                   Pulcherrima Achird Zubenelgenubi Vindemiatrix Sadachbia
                   Sadaltager Sulafat
```

## Cost and sound

Pick by what matters more for the text at hand.

| Model                                         | Charged by | Text limit | Note                                 |
| --------------------------------------------- | ---------- | ---------- | ------------------------------------ |
| `google/gemini-3.8-flash-lite-tts`            | second     | 10,000     | closest to Mandarin as Taiwan speaks |
| `google/gemini-3.8-flash-tts`                 | second     | 10,000     | most exact, at a higher price        |
| `openai/tts-1`                                | character  | 4,096      | cheapest for Chinese                 |
| `elevenlabs/eleven-v3`                        | character  | 10,000     | most expressive                      |
| `elevenlabs/eleven-multilingual-v2`           | character  | 10,000     | as v3's price                        |
| `elevenlabs/eleven-turbo-v2-5`, `-flash-v2-5` | character  | 10,000     | half v3's price                      |
