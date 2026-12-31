import axios from "axios";
import { ApiError } from "../errors/ApiError";

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;

// Another API did not answer. Axios errors contain the API key, so only the
// status is kept. Not a 502-504: the frontend repeats those requests, because
// it takes them for our own server waking up.
export class SourceError extends ApiError {
	constructor(public source: string, public sourceStatus?: number) {
		super(500, `${source} is not available (${sourceStatus ?? "no answer"})`);
	}
}

interface Options {
	params?: Record<string, unknown>;
	headers?: Record<string, string>;
}

export const fetchJson = async <T>(
	source: string,
	url: string,
	options: Options = {}
): Promise<T> => {
	try {
		const { data } = await axios.get<T>(url, { ...options, timeout: 5_000 });
		return data;
	} catch (err) {
		throw new SourceError(
			source,
			axios.isAxiosError(err) ? err.response?.status : undefined
		);
	}
};

const MAX_ENTRIES = 1000;
const store = new Map<string, { expires: number; value: Promise<unknown> }>();

// Remembers answers, because the free APIs have daily limits. Requests that
// come in at the same time share one call. Failures are not remembered.
export const cached = <T>(
	key: string,
	ttlMs: number,
	load: () => Promise<T>
): Promise<T> => {
	const hit = store.get(key);
	if (hit && hit.expires > Date.now()) return hit.value as Promise<T>;

	const value = load();
	store.delete(key); // so that it moves to the end, as the newest;
	store.set(key, { expires: Date.now() + ttlMs, value });
	value.catch(() => {
		if (store.get(key)?.value === value) store.delete(key);
	});

	const oldest = store.keys().next().value;
	if (store.size > MAX_ENTRIES && oldest !== undefined) store.delete(oldest);
	return value;
};

export const clearCache = () => store.clear();
