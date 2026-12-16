# Image generation

The tool this application offers for turning a prompt into an image, and what
it hands back.

The model stores what it generates and answers with a link to it. That link is
presigned and stands for a day, and it is handed on exactly as given: a call is
one-shot, so the caller reaches the image while the link still stands. The
Worker carries the image itself only where a deployment asked for a backup,
which is its own feature, and then the reply links to the copy instead.

More than one model generates here, and they do not agree on words.
`google/nano-banana-pro` calls the resolution `image_size` where the other
nano banana models call it `resolution`. The GPT Image models call the encoding
`jpeg` rather than `jpg`, and are asked for neither a shape nor a resolution
but for a size in pixels. So the tool keeps a vocabulary of its own and every
model states how much of it it answers to — a painter, in the glossary's words
— translating at the moment the request is made. The point of it is that a
caller says `aspect_ratio`, `format` and `resolution` whichever model generates.

A GPT Image model is reached by naming a shape and a resolution, as any other
model is. A resolution stands for about as many pixels whichever model
generates — `1K` about a million, `2K` about four million — so a caller choosing
between models by these words gets images of about the same size: the width and
height are the shape's, at that area, each a multiple of 16 as the model
requires.

A GPT Image model draws any width and height within its limits, which a shape and
a resolution reach only thirty of, so `size` names them exactly. It is that one
family's word, kept in the one vocabulary rather than in a schema of its own per
model: a client may flatten such a schema back into one list and lose which word
belongs to which model, as Claude Code was seen to. A size is checked against
the limits the models document — each edge a multiple of 16 and at most 3840, no
further from square than 3:1, between 655,360 and 8,294,400 pixels — and refused
when it breaks one, naming that one. A size beside a shape or a resolution is
refused rather than either being believed, so `resolution` falls back to its
smallest only after the caller is heard.

`4K` is where a GPT Image model falls short: it draws at most 8,294,400 pixels,
the area of `3840x2160`, so its `4K` is that many pixels at the shape asked for —
`2880x2880` at `1:1`, where a nano banana model draws `4096x4096`. It draws no
shape further from square than 3:1 either. A call to one naming no shape is
drawn at `1:1`, the cheapest shape at any resolution, rather than leaving the
size to the model.

Editing an existing image is a tool of its own rather than part of this one, so
the reference images a model can take are no part of this vocabulary.

A call naming no model is generated with `openai/gpt-image-2.6-flare`. The
same reason that picks the smallest resolution picks it: a caller who said
nothing has not asked to pay more, and at the defaults — `1K`, `1:1`, `low` — it
is reported to take about 823 output tokens to the 1,120 of
`google/nano-banana-2.1`, at the same price per token. `openai/gpt-image-2.5-flare`
is reported to take about 196 and is cheaper still; 2.6 is chosen over it for
what it draws, a judgement rather than a measurement. Neither token count was
measured here. The default stops at `4K` and at shapes within 3:1 of square, so
a call naming none of the models that go further is refused with the way out
rather than quietly drawn smaller.

`google/nano-banana-3` draws everything the other nano banana models draw and
more: four shapes further from square — `1:4`, `4:1`, `1:8` and `8:1` — `8K`,
and a transparent background, which Google stores only as PNG. Its `8K` is
taken on more than the schema's word: asked for it at 16:9, it has answered with
an image 10880 pixels wide.

Google documents nothing under the name `google/nano-banana-2.1`, so what it
can be asked for is what Cloudflare's schema for it admits, and that is what
`google/nano-banana-2` admits. Its 4K is not taken on the schema's word alone,
since the lite model's schema offers a 4K it never generates: asked for 4K at
16:9, it has answered with an image 5504 pixels wide.

A call naming no resolution is generated at the smallest one. It is the
cheapest, and a caller who said nothing has not asked to pay more; which one
the model would otherwise reach for is undocumented, so naming one is also what
makes the same call answer the same way twice.

A GPT Image model can also be asked how much to put into an image, from `low`
to `max`, or `auto` to leave it to the model. A call to one naming no quality
is generated at `low`, for the reason that picks the smallest resolution: what
an image costs follows the tokens it takes, a higher quality takes more, and a
caller who said nothing has not asked to pay more. Left to `auto` the model
decides from the prompt, so naming one is also what makes the same call answer
the same way twice.

The newest models can also be asked how much to think before they draw —
`thinking`, at `low`, `medium` or `high`. OpenAI calls it `complexity` and
Google `thinking_level`; the older models have no such word. A call naming none
is sent the level the model's maker documents as its own: `high` for a GPT Image
2.6 model, which costs nothing more, and `medium` for `google/nano-banana-3`,
which is also the least the binding admits — Google's `minimal` is refused by it.
Naming one is what makes the same call answer the same way twice.

A GPT Image 2.6 model can draw an animated gif as well: a number of frames,
from 2 to 16, each shown for a number of milliseconds, at least 20. A call naming
neither is sent OpenAI's own 9 frames of 200 milliseconds. A still has no
frames, so naming either for any other encoding is refused. A gif's frame size
cannot be asked through the binding — every size named has been refused, and
left to the model it draws `512x512` — so a gif is asked for no size: a shape
named for one is refused, and of the resolutions only `1K`, the smallest and the
one every call carries when none is named, is let through.

The background a GPT Image model or `google/nano-banana-3` paints is the
caller's to choose as well: left transparent or painted opaque, or left to the
model when neither is named. The other nano banana models cannot leave one
transparent, so asking them for an opaque background asks for what they already
paint: that is let through, and nothing about the background is sent.
Transparency needs an encoding that can hold it, and jpg cannot, so a
transparent background stored as jpg is refused whichever model is named. A gif
can hold it, and has been answered with one.

A request the chosen model cannot honour is refused before it is sent, because
the alternative is an image that quietly is not what was asked for: an encoding
that fell back to the model's own, a shape or a resolution the model never had,
a quality or a level of thinking it ignored, a background painted over, frames
that never move. Each refusal names the way out — what the model can do
instead, or, where it can do nothing of the kind, every model that could — so a
caller can ask again rather than only be told no. Those models are read from
what each model is recorded as able to do, so one added later is offered
without the sentence being rewritten. What the schema cannot state, the call
itself enforces.

What each model accepts, costs and defaults to is kept in the `image-models`
guide rather than in the arguments' descriptions. Those are read on every
listing, whether or not a caller needs any of it, and a description naming
models per argument grew with every model added; each argument now says only
what it chooses, and the description of `model` says where the rest is.

The format a caller asks for is not a promise about the stored image —
one asked for as PNG has come back stored as JPEG — so what the reply says
about the encoding is read from the store rather than from the request. One
byte is enough to be told: the store answers with the encoding while the image
stays where it is. A store that will not answer leaves the format the caller
asked for as the best that can be said.

The address the store is asked at is the one the binding answered with, and it
is requested on that alone. Nothing about it is checked, because nothing else
decides what the Worker reaches for: a link it should not follow would have to
come from Workers AI itself.

Which AI Gateway the model is reached through is a deployment's answer rather
than a caller's, because it decides how the inference is billed and rate
limited. Naming none is not the absence of a gateway — the account's default
one answers instead — so the choice is which gateway, never whether. A name is
therefore left out entirely rather than sent empty: an empty one is refused as
a missing gateway rather than read as none.

The reply states the link three ways, because three readers need it: a resource
link for the client that follows one, structured content for whatever parses the
reply, and text for the model — the only path by which the link reaches the
person who has to fetch the file. A client that renders neither of the first two
still leaves that person able to save what was generated, so the text says how
long the link stands as well as where it points.

## Includes

- `test/image.spec.ts`

## `I-001` The tool is offered

| Step  | Statement                    |
| ----- | ---------------------------- |
| Given | an endpoint serving the tool |
| When  | a client lists the tools     |
| Then  | `create_image` is among them |

## `I-002` A prompt becomes an image

| Step  | Statement                            |
| ----- | ------------------------------------ |
| Given | a prompt                             |
| When  | `create_image` is called with it     |
| Then  | the model generates from that prompt |

## `I-003` The model a caller names nothing for

| Step  | Statement                                        |
| ----- | ------------------------------------------------ |
| Given | a call naming no model                           |
| When  | `create_image` is called                         |
| Then  | `openai/gpt-image-2.6-flare` generates the image |

## `I-004` What the caller asks of the generation

| Step  | Statement                                                                       |
| ----- | ------------------------------------------------------------------------------- |
| Given | a model, and an aspect ratio, a format, a resolution, a quality or a background |
| When  | `create_image` is called with them                                              |
| Then  | that model receives each one under the name it uses                             |

## `I-005` The image is linked rather than carried

| Step  | Statement                                                                                   |
| ----- | ------------------------------------------------------------------------------------------- |
| Given | a model answering with a link to the image it generated, and a deployment keeping no copies |
| When  | `create_image` replies                                                                      |
| Then  | the reply carries that link as given                                                        |

## `I-006` The encoding the stored image is in

| Step  | Statement                                                    |
| ----- | ------------------------------------------------------------ |
| Given | a store saying what the image is encoded as                  |
| When  | `create_image` replies                                       |
| Then  | the link states that encoding, whatever the caller asked for |

## `I-007` An encoding the store will not give

| Step  | Statement                                                  |
| ----- | ---------------------------------------------------------- |
| Given | a store that will not say, and a caller who named a format |
| When  | `create_image` replies                                     |
| Then  | the link states the format the caller asked for            |

## `I-008` A model answering without a link

| Step  | Statement                              |
| ----- | -------------------------------------- |
| Given | an answer carrying no link to an image |
| When  | `create_image` replies                 |
| Then  | the call fails                         |

## `I-009` An encoding nobody can give

| Step  | Statement                                                   |
| ----- | ----------------------------------------------------------- |
| Given | a store that will not say, and a caller who named no format |
| When  | `create_image` replies                                      |
| Then  | the link states no encoding                                 |

## `I-010` The image stays where it is

| Step  | Statement                                    |
| ----- | -------------------------------------------- |
| Given | a store holding the image that was generated |
| When  | `create_image` asks what it is encoded as    |
| Then  | it asks for a single byte                    |

## `I-011` The gateway a deployment names

| Step  | Statement                                 |
| ----- | ----------------------------------------- |
| Given | a deployment naming an AI Gateway         |
| When  | `create_image` generates                  |
| Then  | the model is reached through that gateway |

## `I-012` A deployment naming no gateway

| Step  | Statement                         |
| ----- | --------------------------------- |
| Given | a deployment naming no AI Gateway |
| When  | `create_image` generates          |
| Then  | the generation names none         |

## `I-013` The reply is also structured

| Step  | Statement                                                                  |
| ----- | -------------------------------------------------------------------------- |
| Given | a model answering with a link to the image it generated                    |
| When  | `create_image` replies                                                     |
| Then  | the structured content carries that link and the encoding the reply states |

## `I-014` A structured reply with no encoding to give

| Step  | Statement                                                   |
| ----- | ----------------------------------------------------------- |
| Given | a store that will not say, and a caller who named no format |
| When  | `create_image` replies                                      |
| Then  | the structured content states no encoding                   |

## `I-015` The tool says what it answers with

| Step  | Statement                                                    |
| ----- | ------------------------------------------------------------ |
| Given | an endpoint serving the tool                                 |
| When  | a client lists the tools                                     |
| Then  | `create_image` states the shape of the reply it answers with |

## `I-016` The link reaches the person who has to fetch it

| Step  | Statement                                                  |
| ----- | ---------------------------------------------------------- |
| Given | a model answering with a link to the image it generated    |
| When  | `create_image` replies                                     |
| Then  | the reply states that link in text, and how long it stands |

## `I-017` The resolution a caller names nothing for

| Step  | Statement                      |
| ----- | ------------------------------ |
| Given | a call naming no resolution    |
| When  | `create_image` generates       |
| Then  | the image is generated at `1K` |

## `I-018` An encoding the model cannot store

| Step  | Statement                                    |
| ----- | -------------------------------------------- |
| Given | an encoding the chosen model does not store  |
| When  | `create_image` is called                     |
| Then  | the call fails and nothing reaches the model |

## `I-019` A resolution the model cannot generate

| Step  | Statement                                       |
| ----- | ----------------------------------------------- |
| Given | a resolution the chosen model does not generate |
| When  | `create_image` is called                        |
| Then  | the call fails and nothing reaches the model    |

## `I-020` A shape the model cannot draw

| Step  | Statement                                      |
| ----- | ---------------------------------------------- |
| Given | an aspect ratio the chosen model does not draw |
| When  | `create_image` is called                       |
| Then  | the call fails and nothing reaches the model   |

## `I-021` A quality the model cannot be asked for

| Step  | Statement                                                  |
| ----- | ---------------------------------------------------------- |
| Given | a quality, and a chosen model that cannot be asked for one |
| When  | `create_image` is called                                   |
| Then  | the call fails and nothing reaches the model               |

## `I-022` The quality a caller names nothing for

| Step  | Statement                                     |
| ----- | --------------------------------------------- |
| Given | a call to a GPT Image model naming no quality |
| When  | `create_image` generates                      |
| Then  | the image is generated at `low`               |

## `I-023` A background the model cannot leave transparent

| Step  | Statement                                                          |
| ----- | ------------------------------------------------------------------ |
| Given | a transparent background, and a chosen model that cannot leave one |
| When  | `create_image` is called                                           |
| Then  | the call fails and nothing reaches the model                       |

## `I-024` An opaque background from a model that paints nothing else

| Step  | Statement                                                                  |
| ----- | -------------------------------------------------------------------------- |
| Given | an opaque background, and a chosen model that cannot leave one transparent |
| When  | `create_image` generates                                                   |
| Then  | the model is asked for no background                                       |

## `I-025` Transparency in an encoding that cannot hold it

| Step  | Statement                                    |
| ----- | -------------------------------------------- |
| Given | a transparent background stored as jpg       |
| When  | `create_image` is called                     |
| Then  | the call fails and nothing reaches the model |

## `I-026` The thinking a caller names nothing for

| Step  | Statement                                                                |
| ----- | ------------------------------------------------------------------------ |
| Given | a call naming no level of thinking, to a model that can be asked for one |
| When  | `create_image` generates                                                 |
| Then  | the model is asked for the level its maker documents as its own          |

## `I-027` Thinking the model cannot be asked for

| Step  | Statement                                                |
| ----- | -------------------------------------------------------- |
| Given | a level of thinking the chosen model cannot be asked for |
| When  | `create_image` is called                                 |
| Then  | the call fails and nothing reaches the model             |

## `I-028` The shape a GPT Image model is named nothing for

| Step  | Statement                                             |
| ----- | ----------------------------------------------------- |
| Given | a call to a GPT Image model naming no shape           |
| When  | `create_image` generates                              |
| Then  | the model is asked for `1:1` at the resolution's size |

## `I-029` The frames a gif is named nothing for

| Step  | Statement                                           |
| ----- | --------------------------------------------------- |
| Given | a gif, and a call naming no frames and no duration  |
| When  | `create_image` generates                            |
| Then  | the model is asked for 9 frames of 200 milliseconds |

## `I-030` Frames for a still

| Step  | Statement                                                       |
| ----- | --------------------------------------------------------------- |
| Given | a number of frames or a frame duration, for an encoding not gif |
| When  | `create_image` is called                                        |
| Then  | the call fails and nothing reaches the model                    |

## `I-031` A size for a gif

| Step  | Statement                                             |
| ----- | ----------------------------------------------------- |
| Given | a gif, and a shape, a size or a resolution above `1K` |
| When  | `create_image` is called                              |
| Then  | the call fails and nothing reaches the model          |

## `I-032` A gif is asked for no size

| Step  | Statement                      |
| ----- | ------------------------------ |
| Given | a gif                          |
| When  | `create_image` generates       |
| Then  | the model is asked for no size |

## `I-033` The tool says where each model's limits are written

| Step  | Statement                                                    |
| ----- | ------------------------------------------------------------ |
| Given | an endpoint serving the tool                                 |
| When  | a client lists the tools                                     |
| Then  | `create_image` points to the `image-models` guide on `model` |

## `I-034` A size a GPT Image model is named

| Step  | Statement                                      |
| ----- | ---------------------------------------------- |
| Given | a GPT Image model and a size within its limits |
| When  | `create_image` generates                       |
| Then  | the model is asked for that size as named      |

## `I-035` A size for a model asked for none

| Step  | Statement                                    |
| ----- | -------------------------------------------- |
| Given | a nano banana model and a size               |
| When  | `create_image` is called                     |
| Then  | the call fails and nothing reaches the model |

## `I-036` A size beside a shape or a resolution

| Step  | Statement                                    |
| ----- | -------------------------------------------- |
| Given | a size, and a shape or a resolution          |
| When  | `create_image` is called                     |
| Then  | the call fails and nothing reaches the model |

## `I-037` A size outside the model's limits

| Step  | Statement                                                                              |
| ----- | -------------------------------------------------------------------------------------- |
| Given | a size not of the form `WIDTHxHEIGHT`, or breaking one of the GPT Image models' limits |
| When  | `create_image` is called                                                               |
| Then  | the call fails and nothing reaches the model                                           |
