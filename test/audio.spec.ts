import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { setupNetwork } from '@msw/cloudflare';
import { env, exports } from 'cloudflare:workers';
import { http, HttpResponse } from 'msw';
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { asMatched } from './access';
import { aiAnswering, type Generation } from './workers-ai';

// A link of the shape Workers AI really answers with: a presigned R2 URL whose
// signature and expiry ride in the query, and whose path carries no hint of
// what it holds. The tool hands it on without reading anything into it.
const AUDIO_PATH = 'https://ai-gateway-outputs.example.r2.cloudflarestorage.com/provider-outputs/stand-in/stand-in';
const AUDIO = `${AUDIO_PATH}?X-Amz-Expires=86400&X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=stand-in`;

// Standing in for the store the link points at. It is asked for one byte, and
// what it answers with is the encoding the reply reports.
const network = setupNetwork();

// What the store was asked for, so a test can say that the audio was left
// where it is rather than pulled through the Worker.
let ranges: (string | null)[] = [];

const storeHolding = (contentType: string) =>
	http.get(AUDIO_PATH, ({ request }) => {
		ranges.push(request.headers.get('range'));

		return new HttpResponse(null, { status: 206, headers: { 'content-type': contentType } });
	});

const storeRefusing = () => http.get(AUDIO_PATH, () => new HttpResponse(null, { status: 403 }));

// The gateway wraps the model's output; `gatewayMetadata` rides along on some
// answers and not others, which is why nothing but the link is read.
const answering = (audio: string) => ({ state: 'Completed', result: { audio } });

// The other shape an answer comes in, as a Gemini model was seen to give it:
// the audio itself as a `data:` URL, with no envelope around it. These bytes
// are a WAV header's first four, which is all a test needs to follow.
const CARRIED_DATA = 'UklGRg==';
const carrying = { audio: `data:audio/wav;base64,${CARRIED_DATA}` };

const ENDPOINT = new URL('https://creator.example.com/mcp');

// A binding assigned here is what the Worker answers with, so every client
// states the deployment its own test is about. Whatever the last one set stays
// until the next one says otherwise — and a `.dev.vars` on the machine running
// this is what the first one inherits — which is why each is named every time
// rather than only the one under test. A deployment names a gateway by setting
// a secret, so naming none here leaves the binding undefined; backups are named
// off, because what this feature promises is what a deployment keeping no
// copies sees.
// The bucket the pool simulates, held before any test swaps a refusing one in.
const BUCKET = env.BUCKET;

const connect = async (ai: Ai, AI_GATEWAY?: string, deployment: Record<string, unknown> = {}) => {
	Object.assign(env, { AI: ai, AI_GATEWAY, BUCKET, BACKUP: undefined }, deployment);

	const client = new Client({ name: 'test-harness', version: '0.0.0' });
	await client.connect(
		new StreamableHTTPClientTransport(ENDPOINT, {
			// Access is settled in its own feature; every caller here arrives matched.
			fetch: async (url, init) => exports.default.fetch(asMatched(new Request(url, init))),
		}),
	);

	return client;
};

// A deployment keeping copies, which is the only one that offers the models
// handing their audio over, and the only one that can link to what they hand.
const KEEPING = {
	BACKUP: 'yes',
	R2_ACCOUNT_ID: 'stand-in-account',
	R2_ACCESS_KEY_ID: 'stand-in-key',
	R2_SECRET_ACCESS_KEY: 'stand-in-secret',
	R2_BUCKET_NAME: 'stand-in-bucket',
};

let client: Client;
let generations: Generation[];
let workersAi: ReturnType<typeof aiAnswering>;

beforeAll(() => network.enable());
afterAll(() => network.disable());

beforeEach(async () => {
	ranges = [];
	network.resetHandlers(storeHolding('audio/mpeg'));

	workersAi = aiAnswering(answering(AUDIO));
	generations = workersAi.generations;
	client = await connect(workersAi.ai);
});

/** Serves the rest of a test from a deployment keeping copies, where the Gemini models are offered. */
const keepingCopies = async () => {
	await client.close();
	client = await connect(workersAi.ai, undefined, KEEPING);
};

afterEach(() => client.close());

const createAudio = (args: Record<string, unknown>) => client.callTool({ name: 'create_audio', arguments: args });

type Content = Awaited<ReturnType<Client['callTool']>>['content'];

// A promise about the link or the text is a promise about that block, not about
// where in the reply it sits.
const linkIn = (content: Content) => content?.find(({ type }) => type === 'resource_link');
const audioIn = (content: Content) => content?.find(({ type }) => type === 'audio');
const textIn = (content: Content) => content?.find(({ type }) => type === 'text');

describe('audio generation', () => {
	// @behavior AU-001
	it('should offer the tool when a client lists them', async () => {
		const { tools } = await client.listTools();

		expect(tools.map(({ name }) => name)).toContain('create_audio');
	});

	// @behavior AU-002
	it('should speak the text when the tool is called', async () => {
		await createAudio({ text: 'the tide is turning' });

		expect(generations[0].inputs).toMatchObject({ text: 'the tide is turning' });
	});

	// @behavior AU-003
	it('should speak with gemini-3.8-flash-lite-tts when no model is named', async () => {
		await keepingCopies();
		await createAudio({ text: 'the tide is turning' });

		expect(generations[0].model).toBe('google/gemini-3.8-flash-lite-tts');
	});

	// An exact match rather than a subset: a key the model never asked for is
	// as wrong as a key under the wrong name.
	// @behavior AU-004
	it('should ask tts-1 in its own words when it is the model', async () => {
		await createAudio({ text: 'the tide is turning', model: 'openai/tts-1', voice: 'nova', format: 'flac', speed: 1.25 });

		expect(generations[0].inputs).toStrictEqual({
			text: 'the tide is turning',
			voice: 'nova',
			response_format: 'flac',
			speed: 1.25,
		});
	});

	// @behavior AU-004
	it.each(['google/gemini-3.8-flash-tts', 'google/gemini-3.8-flash-lite-tts'])(
		'should ask %s in its own words when it is the model',
		async (model) => {
			await keepingCopies();
			await createAudio({ text: 'the tide is turning', model, voice: 'Kore' });

			expect(generations[0].inputs).toStrictEqual({ text: 'the tide is turning', voice: 'Kore' });
		},
	);

	// WAV is all a Gemini model gives, so asking for it is already met and
	// there is no key to send it under.
	// @behavior AU-027
	it('should speak without an encoding when a model that gives only wav is asked for wav', async () => {
		await keepingCopies();
		await createAudio({ text: 'the tide is turning', model: 'google/gemini-3.8-flash-tts', format: 'wav' });

		expect(generations[0].inputs).toStrictEqual({ text: 'the tide is turning' });
	});

	// @behavior AU-004
	it.each(['elevenlabs/eleven-v3', 'elevenlabs/eleven-multilingual-v2', 'elevenlabs/eleven-turbo-v2-5', 'elevenlabs/eleven-flash-v2-5'])(
		'should ask %s in its own words when it is the model',
		async (model) => {
			await createAudio({ text: 'the tide is turning', model, voice: 'JBFqnCBsd6RMkjVDRZzb', format: 'mp3', speed: 1.2 });

			expect(generations[0].inputs).toStrictEqual({
				text: 'the tide is turning',
				voice_id: 'JBFqnCBsd6RMkjVDRZzb',
				output_format: 'mp3_44100_128',
				voice_settings: { speed: 1.2 },
			});
		},
	);

	// @behavior AU-005
	it('should carry the link as given when the model answers', async () => {
		const { content } = await createAudio({ text: 'the tide is turning' });

		expect(linkIn(content)).toMatchObject({ type: 'resource_link', uri: AUDIO });
	});

	// @behavior AU-006
	it('should state what the store holds when the caller asked for something else', async () => {
		const { content } = await createAudio({ text: 'the tide is turning', model: 'openai/tts-1', format: 'flac' });

		expect(linkIn(content)).toMatchObject({ mimeType: 'audio/mpeg' });
	});

	// @behavior AU-007
	it('should state the encoding the caller asked for when the store will not say', async () => {
		network.resetHandlers(storeRefusing());

		const { content } = await createAudio({ text: 'the tide is turning', model: 'openai/tts-1', format: 'wav' });

		expect(linkIn(content)).toMatchObject({ mimeType: 'audio/wav' });
	});

	// @behavior AU-007
	it('should state the encoding the caller asked for when the store cannot be reached', async () => {
		network.resetHandlers(http.get(AUDIO_PATH, () => HttpResponse.error()));

		const { content } = await createAudio({ text: 'the tide is turning', model: 'openai/tts-1', format: 'opus' });

		expect(linkIn(content)).toMatchObject({ mimeType: 'audio/ogg' });
	});

	// @behavior AU-008
	it('should fail when the model answers without a link', async () => {
		const stranded = await connect(aiAnswering({ state: 'Completed', result: {} }).ai);

		const result = await stranded.callTool({ name: 'create_audio', arguments: { text: 'the tide is turning' } });

		expect(result.isError).toBe(true);
		await stranded.close();
	});

	// @behavior AU-009
	it('should state no encoding when neither the store nor the caller gives one', async () => {
		network.resetHandlers(storeRefusing());

		const { content } = await createAudio({ text: 'the tide is turning' });

		expect(linkIn(content)).not.toHaveProperty('mimeType');
	});

	// @behavior AU-010
	it('should ask the store for a single byte when it asks what the audio is', async () => {
		await createAudio({ text: 'the tide is turning' });

		expect(ranges).toEqual(['bytes=0-0']);
	});

	// @behavior AU-011
	it('should reach the model through the gateway when a deployment names one', async () => {
		const workersAi = aiAnswering(answering(AUDIO));
		const routed = await connect(workersAi.ai, 'hibi');

		await routed.callTool({ name: 'create_audio', arguments: { text: 'the tide is turning' } });

		expect(workersAi.generations[0].options).toMatchObject({ gateway: { id: 'hibi' } });
		await routed.close();
	});

	// @behavior AU-012
	it('should carry the link and its encoding as structured content when the model answers', async () => {
		const { structuredContent } = await createAudio({ text: 'the tide is turning' });

		expect(structuredContent).toStrictEqual({ uri: AUDIO, mime_type: 'audio/mpeg' });
	});

	// @behavior AU-013
	it('should state the shape of its reply when a client lists the tools', async () => {
		const { tools } = await client.listTools();

		const outputSchema = tools.find(({ name }) => name === 'create_audio')?.outputSchema;
		expect(outputSchema).toMatchObject({ properties: { uri: { type: 'string' }, mime_type: { type: 'string' } } });
		// Audio handed over in the answer is linked through the copy, so every reply states a link.
		expect(outputSchema?.required ?? []).toContain('uri');
	});

	// @behavior AU-014
	it('should state the link in text when the model answers', async () => {
		const { content } = await createAudio({ text: 'the tide is turning' });

		expect(textIn(content)).toMatchObject({ text: expect.stringContaining(AUDIO) });
	});

	// @behavior AU-014
	it('should say how long the link stands when it states it in text', async () => {
		const { content } = await createAudio({ text: 'the tide is turning' });

		expect(textIn(content)).toMatchObject({ text: expect.stringMatching(/about a day/) });
	});
	// A refusal is a promise about what did NOT happen as much as about the
	// reply: the point of refusing is that nothing is billed and nothing is
	// generated, so every case says the model was never reached.
	// @behavior AU-015
	it.each([
		['openai/tts-1', 4097],
		['google/gemini-3.8-flash-lite-tts', 10001],
	])('should refuse when the text is longer than %s speaks', async (model, length) => {
		await keepingCopies();
		const result = await createAudio({ text: 'a'.repeat(length), model });

		expect(result.isError).toBe(true);
		expect(generations).toHaveLength(0);
	});

	// @behavior AU-016
	it('should refuse when eleven-v3 is asked without a voice', async () => {
		const result = await createAudio({ text: 'the tide is turning', model: 'elevenlabs/eleven-v3' });

		expect(result.isError).toBe(true);
		expect(generations).toHaveLength(0);
	});

	// @behavior AU-017
	it.each([
		['openai/tts-1', 'JBFqnCBsd6RMkjVDRZzb'],
		['google/gemini-3.8-flash-tts', 'nova'],
	])('should refuse a voice %s does not have', async (model, voice) => {
		await keepingCopies();
		const result = await createAudio({ text: 'the tide is turning', model, voice });

		expect(result.isError).toBe(true);
		expect(generations).toHaveLength(0);
	});

	// @behavior AU-018
	it('should refuse an encoding other than wav from a Gemini model', async () => {
		await keepingCopies();
		const result = await createAudio({ text: 'the tide is turning', model: 'google/gemini-3.8-flash-lite-tts', format: 'mp3' });

		expect(result.isError).toBe(true);
		expect(generations).toHaveLength(0);
	});

	// @behavior AU-019
	it('should refuse a speed from a Gemini model', async () => {
		await keepingCopies();
		const result = await createAudio({ text: 'the tide is turning', model: 'google/gemini-3.8-flash-tts', speed: 1.5 });

		expect(result.isError).toBe(true);
		expect(generations).toHaveLength(0);
	});

	// @behavior AU-018
	it('should refuse an encoding the model cannot store', async () => {
		const result = await createAudio({
			text: 'the tide is turning',
			model: 'elevenlabs/eleven-v3',
			voice: 'JBFqnCBsd6RMkjVDRZzb',
			format: 'wav',
		});

		expect(result.isError).toBe(true);
		expect(generations).toHaveLength(0);
	});

	// Speed 1 is what this model does anyway, so the request is already met and
	// the key is simply not among what it is asked.
	// @behavior AU-020
	it('should speak without a speed when a model that cannot vary is asked for no change', async () => {
		await keepingCopies();
		await createAudio({ text: 'the tide is turning', model: 'google/gemini-3.8-flash-tts', speed: 1 });

		expect(generations[0].inputs).toStrictEqual({ text: 'the tide is turning' });
	});
	// The refusal exists so the caller can ask again, which it can only do if
	// the reason reaches it. `isError` alone would leave it guessing.
	// @behavior AU-021
	it('should say the way out when it refuses', async () => {
		await keepingCopies();
		const result = await createAudio({ text: 'the tide is turning', model: 'google/gemini-3.8-flash-tts', speed: 1.5 });

		expect(textIn(result.content)).toMatchObject({ text: expect.stringContaining('Drop `speed`') });
	});

	// A per-model limit cannot be stated in a JSON Schema whose type must be
	// object, so the argument's own description is the only place a caller can
	// read it. Nothing else in this suite would notice it going missing.
	// @behavior AU-022
	it('should state what each model accepts on the arguments when a client lists the tools', async () => {
		const { tools } = await client.listTools();
		const properties = tools.find(({ name }) => name === 'create_audio')?.inputSchema.properties as
			Record<string, { description?: string }> | undefined;

		expect(properties?.voice.description).toContain('The ElevenLabs models take an ElevenLabs voice ID, and require one');
		expect(properties?.format.description).toContain('The ElevenLabs models store only mp3 or opus');
		expect(properties?.speed.description).toContain('the ElevenLabs models between 0.7 and 1.2');
		expect(properties?.voice.description).toContain('The Gemini models name one of');
		expect(properties?.format.description).toContain('The Gemini models store only wav');
	});

	// The range belongs to the model, not to the tool: it lives in that
	// speaker beside every other per-model limit, so a model with a different
	// range would be described by its own entry rather than by this schema.
	// @behavior AU-023
	it.each([[{ model: 'openai/tts-1', speed: 5 }], [{ model: 'elevenlabs/eleven-flash-v2-5', voice: 'JBFqnCBsd6RMkjVDRZzb', speed: 1.5 }]])(
		'should refuse a speed outside the range the model reaches: %o',
		async (asked) => {
			const result = await createAudio({ text: 'the tide is turning', ...asked });

			expect(result.isError).toBe(true);
			expect(generations).toHaveLength(0);
		},
	);

	// Which shape an answer comes in decides the reply, whatever model gave it,
	// so these name a model that has so far always answered with a link.
	describe('when the model answers with the audio itself', () => {
		const COPY = /^https:\/\/stand-in-account\.r2\.cloudflarestorage\.com\/stand-in-bucket\/backup\/.+\.wav\?/;

		let carried: Client;

		afterEach(() => carried.close());

		const createCarried = async (deployment: Record<string, unknown>) => {
			carried = await connect(aiAnswering(carrying).ai, undefined, deployment);

			return carried.callTool({ name: 'create_audio', arguments: { text: 'the tide is turning', model: 'openai/tts-1' } });
		};

		// @behavior AU-024
		it('should link to the copy rather than carry the audio', async () => {
			const { content } = await createCarried(KEEPING);

			expect(linkIn(content)).toMatchObject({ uri: expect.stringMatching(COPY), mimeType: 'audio/wav' });
			expect(audioIn(content)).toBeUndefined();
		});

		// A deployment that cannot keep the copy has no link to hand on, and an
		// answer with no audio in it would read as success.
		// @behavior AU-025
		it.each([
			['keeps no copies', {}],
			['cannot keep this one', { ...KEEPING, BUCKET: { put: () => Promise.reject(new Error('the bucket refused')) } }],
		])('should fail saying why when the deployment %s', async (_, deployment) => {
			const result = await createCarried(deployment);

			expect(result.isError).toBe(true);
			expect(textIn(result.content)).toMatchObject({ text: expect.stringContaining('could not be kept') });
		});

		// @behavior AU-026
		it('should state the link to the copy and how long it stands', async () => {
			const { content, structuredContent } = await createCarried(KEEPING);

			const { uri } = structuredContent as { uri: string };
			expect(structuredContent).toStrictEqual({ uri: expect.stringMatching(COPY), mime_type: 'audio/wav' });
			expect(textIn(content)).toMatchObject({ text: expect.stringContaining(uri) });
			expect(textIn(content)).toMatchObject({ text: expect.stringContaining('a day') });
		});
	});

	// Every call to a model that only hands its audio over would be paid for
	// and then fail where nothing can keep it, so such a deployment offers none.
	// @behavior AU-029
	it('should offer no model that hands audio over where no copies are kept', async () => {
		const { tools } = await client.listTools();
		const model = (
			tools.find(({ name }) => name === 'create_audio')?.inputSchema.properties as Record<string, { enum?: string[]; default?: string }>
		)?.model;

		expect(model?.enum).toStrictEqual([
			'openai/tts-1',
			'elevenlabs/eleven-v3',
			'elevenlabs/eleven-multilingual-v2',
			'elevenlabs/eleven-turbo-v2-5',
			'elevenlabs/eleven-flash-v2-5',
		]);
		expect(model?.default).toBe('openai/tts-1');
	});

	// @behavior AU-030
	it('should speak with tts-1 when no model is named where no copies are kept', async () => {
		await createAudio({ text: 'the tide is turning' });

		expect(generations[0].model).toBe('openai/tts-1');
	});

	// Steering a model beyond its arguments is the guide's to say, so the one
	// argument every call fills is where a caller learns that it exists.
	// @behavior AU-028
	it('should point to the guides on the text it speaks', async () => {
		const { tools } = await client.listTools();
		const properties = tools.find(({ name }) => name === 'create_audio')?.inputSchema.properties as
			Record<string, { description?: string }> | undefined;

		expect(properties?.text.description).toContain('read_guide');
	});
});
