import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { nameAsked, type Backup } from './backup';
import { named } from './named';
import { linkFrom, storedEncodingOf } from './stored';

/**
 * The models this tool generates with. Each one answers with a link to what it
 * stored rather than with the image itself; a model that returns image bytes
 * would need a different reply and does not belong on this list.
 */
const MODELS = [
	'google/nano-banana-pro',
	'google/nano-banana-2',
	'google/nano-banana-2.1',
	'google/nano-banana-2-lite',
	'google/nano-banana-3',
	'openai/gpt-image-2.5-flare',
	'openai/gpt-image-2.5-sunburst',
	'openai/gpt-image-2.6-flare',
	'openai/gpt-image-2.6-sunburst',
] as const;

/**
 * The same reason that picks the smallest resolution picks the model: a caller
 * who said nothing has not asked to pay more, and at the defaults this one is
 * reported to take fewer output tokens than `google/nano-banana-2.1`, at the
 * same price per token. `openai/gpt-image-2.5-flare` is reported cheaper still;
 * 2.6 is chosen over it for what it draws.
 */
const DEFAULT_MODEL = 'openai/gpt-image-2.6-flare';

/** The shapes every model here draws; none is further from square than 3:1. */
const COMMON_ASPECT_RATIOS = ['1:1', '3:2', '2:3', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'] as const;
const ASPECT_RATIOS = [...COMMON_ASPECT_RATIOS, '1:4', '4:1', '1:8', '8:1'] as const;
const FORMATS = ['jpg', 'png', 'webp', 'gif'] as const;
const RESOLUTIONS = ['1K', '2K', '4K', '8K'] as const;
const QUALITIES = ['low', 'medium', 'high', 'xhigh', 'max', 'auto'] as const;
const BACKGROUNDS = ['transparent', 'opaque'] as const;
const THINKING_LEVELS = ['low', 'medium', 'high'] as const;

/** OpenAI's own, sent rather than left unnamed so the same call answers the same way twice. */
const DEFAULT_FRAME_COUNT = 9;
const DEFAULT_FRAME_DURATION_MS = 200;

/**
 * The smallest is the default because it is the cheapest, and a caller who
 * said nothing has not asked to pay more. Which one the model would reach for
 * on its own is undocumented, so naming one is also what makes the same call
 * answer the same way twice.
 */
const DEFAULT_RESOLUTION = '1K';

/**
 * The same reason as the resolution's: what an image costs follows the tokens
 * it takes, and a higher quality takes more. Left to `auto`, the model decides
 * from the prompt, so naming one is also what makes the same call answer the
 * same way twice. It applies only to a model that can be asked for a quality.
 */
const DEFAULT_QUALITY = 'low';

type Model = (typeof MODELS)[number];
type AspectRatio = (typeof ASPECT_RATIOS)[number];
type Format = (typeof FORMATS)[number];
type Resolution = (typeof RESOLUTIONS)[number];
type Quality = (typeof QUALITIES)[number];
type Background = (typeof BACKGROUNDS)[number];
type Thinking = (typeof THINKING_LEVELS)[number];

const MIME_TYPES: Record<Format, string> = {
	jpg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
	gif: 'image/gif',
};

/** The same map read the other way: what a file holding this encoding is called. */
const EXTENSIONS: Record<string, string> = Object.fromEntries(Object.entries(MIME_TYPES).map(([format, mime]) => [mime, format]));

/**
 * A request on its way to one model: the caller's words, part-way translated.
 * The shape and the format are already in the model's own names for them,
 * because only the painter knows those names.
 */
type Drawn = {
	prompt: string;
	aspect_ratio?: string;
	format?: string;
	resolution: Resolution;
	size?: string;
	quality?: Quality;
	background?: Background;
	thinking?: Thinking;
	frame_count?: number;
	frame_duration_ms?: number;
};

/**
 * What one model can be asked for, and what it calls each thing. Models name
 * the same idea differently and cannot always do it at all, so the tool keeps
 * one vocabulary and every painter states how much of it it answers to.
 */
type Painter = {
	/** Which of this tool's formats it can store, and what it calls each. */
	formats: Partial<Record<Format, string>>;
	/** Which of this tool's aspect ratios it can draw, and what it calls each. */
	shapes: Partial<Record<AspectRatio, string>>;
	/** Which of this tool's resolutions it can generate. */
	resolutions: readonly Resolution[];
	/** Whether it can be asked for a size in pixels in place of a shape and a resolution. */
	sized: boolean;
	/** Whether it can be asked how much to put into an image. */
	quality: boolean;
	/** Whether it can leave the background transparent. One that cannot paints it opaque. */
	transparent: boolean;
	/** The levels of thinking it can be asked for, and the one its maker documents as its own. */
	thinking?: { levels: readonly Thinking[]; default: Thinking };
	/** The request in the model's own vocabulary. */
	request: (drawn: Drawn) => Record<string, unknown>;
};

/** Every one of these words, called by the model what this tool calls it. */
const alike = <Word extends string>(words: readonly Word[]) => Object.fromEntries(words.map((word) => [word, word])) as Record<Word, Word>;

/**
 * The pixels a GPT Image model is asked for, by resolution and shape. Each is
 * the shape at about the area the resolution stands for on a nano banana model
 * — a million pixels at `1K`, four million at `2K` — with both sides a multiple
 * of 16. `4K` is the most OpenAI draws, 8,294,400 pixels, the area of
 * `3840x2160`, with no side longer than 3840.
 */
const GPT_IMAGE_SIZES: Record<'1K' | '2K' | '4K', Record<(typeof COMMON_ASPECT_RATIOS)[number], string>> = {
	'1K': {
		'1:1': '1024x1024',
		'3:2': '1248x832',
		'2:3': '832x1248',
		'3:4': '880x1168',
		'4:3': '1168x880',
		'4:5': '912x1136',
		'5:4': '1136x912',
		'9:16': '768x1360',
		'16:9': '1360x768',
		'21:9': '1552x656',
	},
	'2K': {
		'1:1': '2048x2048',
		'3:2': '2496x1664',
		'2:3': '1664x2496',
		'3:4': '1760x2352',
		'4:3': '2352x1760',
		'4:5': '1824x2288',
		'5:4': '2288x1824',
		'9:16': '1536x2720',
		'16:9': '2720x1536',
		'21:9': '3120x1328',
	},
	'4K': {
		'1:1': '2880x2880',
		'3:2': '3520x2336',
		'2:3': '2336x3520',
		'3:4': '2480x3312',
		'4:3': '3312x2480',
		'4:5': '2560x3216',
		'5:4': '3216x2560',
		'9:16': '2160x3840',
		'16:9': '3840x2160',
		'21:9': '3824x1632',
	},
};

/**
 * What a size named in pixels must keep to, as the GPT Image models, the only
 * ones asked for one, document it. Each limit is its own sentence so a refusal
 * names the one that was broken.
 */
const whatSizeBreaks = (size: string) => {
	const [, width, height] = (/^(\d+)x(\d+)$/.exec(size) ?? []).map(Number);
	if (!width || !height) return `${size} is not a size. Name it as WIDTHxHEIGHT, such as 1536x1024.`;
	if (width % 16 || height % 16) return `${size} has an edge that is not a multiple of 16.`;
	if (Math.max(width, height) > 3840) return `${size} has an edge longer than 3840.`;
	if (Math.max(width, height) > 3 * Math.min(width, height)) return `${size} is further from square than 3:1.`;
	if (width * height < 655_360) return `${size} is fewer than 655,360 pixels.`;
	if (width * height > 8_294_400) return `${size} is more than 8,294,400 pixels.`;
};

/**
 * Every GPT Image model is asked for a size in pixels rather than a shape, and
 * one named no shape is drawn at `1:1`, the cheapest at any resolution. A gif is
 * asked for no size: through the binding every size named for one is refused,
 * and left alone it is drawn at `512x512`.
 */
const GPT_IMAGE: Painter = {
	formats: { jpg: 'jpeg', png: 'png', webp: 'webp' },
	shapes: alike(COMMON_ASPECT_RATIOS),
	resolutions: ['1K', '2K', '4K'],
	sized: true,
	quality: true,
	transparent: true,
	request: ({ prompt, aspect_ratio, format, resolution, size, quality, background, thinking, frame_count, frame_duration_ms }) => ({
		prompt,
		size:
			format === 'gif'
				? undefined
				: (size ??
					GPT_IMAGE_SIZES[resolution as keyof typeof GPT_IMAGE_SIZES][(aspect_ratio ?? '1:1') as (typeof COMMON_ASPECT_RATIOS)[number]]),
		output_format: format,
		quality,
		background,
		complexity: thinking,
		frame_count,
		frame_duration_ms,
	}),
};

/** The 2.6 models add an animated gif, and how much to plan before drawing, which costs nothing more and is `high` unless named. */
const GPT_IMAGE_2_6: Painter = {
	...GPT_IMAGE,
	formats: { ...GPT_IMAGE.formats, gif: 'gif' },
	thinking: { levels: THINKING_LEVELS, default: 'high' },
};

/**
 * Cloudflare's schemas for these two models admit the same words, and Google
 * documents nothing under the name `google/nano-banana-2.1` to narrow it.
 */
const NANO_BANANA_2: Painter = {
	formats: alike(['jpg', 'png']),
	shapes: alike(COMMON_ASPECT_RATIOS),
	resolutions: ['1K', '2K', '4K'],
	sized: false,
	quality: false,
	transparent: false,
	request: ({ prompt, aspect_ratio, format, resolution }) => ({ prompt, aspect_ratio, output_format: format, resolution }),
};

const PAINTERS: Record<Model, Painter> = {
	'google/nano-banana-pro': {
		formats: alike(['jpg', 'png', 'webp']),
		shapes: alike(COMMON_ASPECT_RATIOS),
		resolutions: ['1K', '2K', '4K'],
		sized: false,
		quality: false,
		transparent: false,
		request: ({ prompt, aspect_ratio, format, resolution }) => ({ prompt, aspect_ratio, output_format: format, image_size: resolution }),
	},
	'google/nano-banana-2': NANO_BANANA_2,
	'google/nano-banana-2.1': NANO_BANANA_2,
	'google/nano-banana-2-lite': {
		formats: alike(['jpg', 'png']),
		shapes: alike(COMMON_ASPECT_RATIOS),
		resolutions: ['1K'],
		sized: false,
		quality: false,
		transparent: false,
		request: ({ prompt, aspect_ratio, format, resolution }) => ({ prompt, aspect_ratio, output_format: format, resolution }),
	},
	/** Google stores a transparent background only as PNG, which jpg's own refusal already keeps to. The binding admits no thinking below `medium`, which Google documents as its default. */
	'google/nano-banana-3': {
		formats: alike(['jpg', 'png']),
		shapes: alike(ASPECT_RATIOS),
		resolutions: ['1K', '2K', '4K', '8K'],
		sized: false,
		quality: false,
		transparent: true,
		thinking: { levels: ['medium', 'high'], default: 'medium' },
		request: ({ prompt, aspect_ratio, format, resolution, background, thinking }) => ({
			prompt,
			aspect_ratio,
			output_format: format,
			resolution,
			background,
			thinking_level: thinking,
		}),
	},
	'openai/gpt-image-2.5-flare': GPT_IMAGE,
	'openai/gpt-image-2.5-sunburst': GPT_IMAGE,
	'openai/gpt-image-2.6-flare': GPT_IMAGE_2_6,
	'openai/gpt-image-2.6-sunburst': GPT_IMAGE_2_6,
};

/** The models that could honour what another refused, which is the way out a refusal names. */
const modelsThat = (can: (painter: Painter) => boolean) => MODELS.filter((model) => can(PAINTERS[model])).join(', ');

const inputSchema = z.object({
	prompt: z.string().describe('What the image should show.'),
	model: z
		.enum(MODELS)
		.default(DEFAULT_MODEL)
		.describe('The model to generate with. What each accepts, costs and defaults to is in the image-models guide, read with read_guide.'),
	aspect_ratio: z.enum(ASPECT_RATIOS).optional().describe('The shape of the image, as its width to its height.'),
	format: z.enum(FORMATS).optional().describe('The encoding the image is stored in. A gif is animated.'),
	resolution: z
		.enum(RESOLUTIONS)
		.optional()
		.describe(
			`How large the image is: about a million pixels at 1K and four million at 2K, whichever model draws it. ${DEFAULT_RESOLUTION} unless named.`,
		),
	size: z.string().optional().describe('The exact width and height in pixels, as WIDTHxHEIGHT, in place of aspect_ratio and resolution.'),
	quality: z.enum(QUALITIES).optional().describe('How much goes into the image.'),
	background: z.enum(BACKGROUNDS).optional().describe('Whether the background is left transparent or painted opaque.'),
	thinking: z.enum(THINKING_LEVELS).optional().describe('How much the model works out before it draws.'),
	frame_count: z.number().int().min(2).max(16).optional().describe('How many frames a gif has.'),
	frame_duration_ms: z.number().int().min(20).optional().describe('How many milliseconds each frame of a gif is shown.'),
	name: nameAsked,
});

const outputSchema = z.object({
	uri: z.string().describe('Where the generated image is stored.'),
	mime_type: z.string().optional().describe('What the stored image is encoded as, when it can be known.'),
});

/** What a caller said, in this tool's words. */
type Asked = Omit<z.infer<typeof inputSchema>, 'model' | 'name'>;

/**
 * A request the chosen model cannot honour is refused before it is sent,
 * because the alternative is an image that quietly is not what was asked for:
 * an encoding that fell back to the model's own, a shape or a resolution it
 * never had, a quality or a level of thinking it ignored, frames that never
 * move. Each refusal names the way out, so a caller can ask again rather than
 * only be told no.
 *
 * It is thrown from the call rather than declared in the schema, because the
 * constraint is per model and a tool's `inputSchema` is one JSON Schema object
 * with nowhere to put it. Thrown, it comes back as a tool error carrying the
 * sentence, which is the form that reaches the model that called.
 */
const refuseWhatItCannotDo = (
	model: Model,
	{ aspect_ratio, format, resolution, size, quality, background, thinking, frame_count, frame_duration_ms }: Asked,
) => {
	const painter = PAINTERS[model];

	// A size and a shape or a resolution would each say how large the image is;
	// rather than pick which to believe, the tool asks for one of them.
	if (size !== undefined && (aspect_ratio !== undefined || resolution !== undefined))
		throw new Error('A size already says the shape and the resolution. Name either `size`, or `aspect_ratio` and `resolution`.');

	if (size !== undefined && !painter.sized)
		throw new Error(
			`${model} cannot be asked for a size. Name \`aspect_ratio\` and \`resolution\` instead, or generate with ${modelsThat((p) => p.sized)}.`,
		);

	const broken = size === undefined ? undefined : whatSizeBreaks(size);
	if (broken) throw new Error(broken);

	if (format !== undefined && painter.formats[format] === undefined)
		throw new Error(`${model} cannot store ${format}. It stores ${Object.keys(painter.formats).join(', ')}.`);

	if (aspect_ratio !== undefined && painter.shapes[aspect_ratio] === undefined)
		throw new Error(`${model} cannot draw ${aspect_ratio}. It draws ${Object.keys(painter.shapes).join(', ')}.`);

	if (resolution !== undefined && !painter.resolutions.includes(resolution))
		throw new Error(`${model} cannot generate ${resolution}. It generates ${painter.resolutions.join(', ')}.`);

	if (quality !== undefined && !painter.quality)
		throw new Error(`${model} cannot be asked for a quality. Drop \`quality\`, or generate with ${modelsThat((p) => p.quality)}.`);

	if (thinking !== undefined && !painter.thinking)
		throw new Error(
			`${model} cannot be asked how much to think. Drop \`thinking\`, or generate with ${modelsThat((p) => p.thinking !== undefined)}.`,
		);

	if (thinking !== undefined && painter.thinking && !painter.thinking.levels.includes(thinking))
		throw new Error(`${model} thinks at ${painter.thinking.levels.join(', ')} alone.`);

	// Asking a model that always paints the background opaque for that same
	// background is a request it already meets, so it is let through and dropped
	// in translation rather than refused.
	if (background === 'transparent' && !painter.transparent)
		throw new Error(
			`${model} cannot leave the background transparent. Drop \`background\`, or generate with ${modelsThat((p) => p.transparent)}.`,
		);

	if (background === 'transparent' && format === 'jpg')
		throw new Error('jpg cannot hold a transparent background. Store it as png or webp.');

	if ((frame_count !== undefined || frame_duration_ms !== undefined) && format !== 'gif')
		throw new Error(
			`Only a gif has frames. Store it as gif with ${modelsThat((p) => p.formats.gif !== undefined)}, ` +
				'or drop `frame_count` and `frame_duration_ms`.',
		);

	// A gif's size is the model's own: every size named for one has been refused
	// through the binding. The smallest resolution is let through as the nearest
	// to what it draws.
	if (format === 'gif' && (aspect_ratio !== undefined || size !== undefined))
		throw new Error('A gif is drawn at a size the model chooses. Drop `aspect_ratio` and `size`.');

	if (format === 'gif' && resolution !== undefined && resolution !== DEFAULT_RESOLUTION)
		throw new Error(`A gif is drawn at a size the model chooses. Drop \`resolution\`, or name ${DEFAULT_RESOLUTION}.`);
};

export const registerCreateImage = (server: McpServer, ai: Ai, backup: Backup | undefined, options?: AiOptions) =>
	server.registerTool(
		'create_image',
		{
			title: 'Create image',
			description: 'Generate an image from a prompt. The reply links to the generated image rather than carrying it.',
			// A name is taken only where a copy is kept to be called by it.
			inputSchema: backup ? inputSchema : (inputSchema.omit({ name: true }) as unknown as typeof inputSchema),
			outputSchema,
		},
		async ({ model, name, ...asked }) => {
			refuseWhatItCannotDo(model, asked);

			const painter = PAINTERS[model];
			const animated = asked.format === 'gif';
			const drawn = {
				...asked,
				aspect_ratio: asked.aspect_ratio && painter.shapes[asked.aspect_ratio],
				format: asked.format && painter.formats[asked.format],
				resolution: asked.resolution ?? DEFAULT_RESOLUTION,
				quality: painter.quality ? (asked.quality ?? DEFAULT_QUALITY) : undefined,
				thinking: painter.thinking && (asked.thinking ?? painter.thinking.default),
				frame_count: animated ? (asked.frame_count ?? DEFAULT_FRAME_COUNT) : undefined,
				frame_duration_ms: animated ? (asked.frame_duration_ms ?? DEFAULT_FRAME_DURATION_MS) : undefined,
			};
			const answer = await ai.run(model, named(painter.request(drawn)), options);
			const link = linkFrom(answer, 'image');
			const fallback = asked.format ? MIME_TYPES[asked.format] : undefined;
			const mimeType = (await storedEncodingOf(link)) ?? fallback;
			const copy = await backup?.(link, { extension: mimeType ? EXTENSIONS[mimeType] : undefined, name });
			const delivered = copy ?? link;

			return {
				content: [
					{
						type: 'resource_link',
						uri: delivered,
						name: 'generated-image',
						title: asked.prompt,
						mimeType,
					},
					{
						type: 'text',
						text: `The image is at ${delivered}. That link works for about a day, so save the image before then.`,
					},
				],
				structuredContent: { uri: delivered, mime_type: mimeType },
			};
		},
	);
