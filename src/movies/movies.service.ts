import { Request, RequestHandler } from "express";
import axios from "axios";
import "../core/evnConfig";
import { cached, HOUR } from "../core/httpClient";
import logger, { loggerErr, loggerInfo } from "../core/loggerConfig";
import { BadRequestError } from "../errors/ApiError";

const tmdbBaseUrl = process.env.TMDB_BASE_URL;
// const baseMovieImage = process.env.TMDB_BASE_MOVIE_IMG;
// TMDB uses the same paths for both: movie/{id}/videos, tv/{id}/videos
export type MediaType = "movie" | "tv";
const tmdb_key = process.env.TMDB_KEY;

// Values are always sent as encoded params, so a client can't change the path
// or replace the api_key.
const tmdbGet = async (path: string, params: Record<string, unknown> = {}) => {
	const { data } = await axios.get(`${tmdbBaseUrl}/${path}`, {
		params: { ...params, api_key: tmdb_key },
		timeout: 10_000,
	});
	return data;
};

const isTmdbId = (id: unknown): id is string =>
	typeof id === "string" && /^\d{1,10}$/.test(id);

export const tmdbIdOf = (req: Request): string => {
	const { id } = req.params;
	if (!isTmdbId(id)) throw new BadRequestError("Invalid ID");
	return id;
};

// * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ used by the features that combine TMDB with other sources;
const tmdbCached = <T>(path: string): Promise<T> =>
	cached(`tmdb/${path}`, 6 * HOUR, () => tmdbGet(path));

// the ids other databases use for the same title;
export const getExternalIds = (type: MediaType, id: string) =>
	tmdbCached<{ imdb_id?: string | null; tvdb_id?: number | null }>(
		`${type}/${id}/external_ids`
	);

export const getTitle = async (type: MediaType, id: string) => {
	const data = await tmdbCached<Record<string, string | undefined>>(
		`${type}/${id}`
	);
	const date = type === "tv" ? data.first_air_date : data.release_date;
	return {
		title: type === "tv" ? data.name : data.title,
		year: date?.slice(0, 4),
	};
};

interface TmdbVideo {
	key: string;
	name: string;
	type: string;
	site: string;
	official: boolean;
}
export const getVideos = async (type: MediaType, id: string) =>
	(await tmdbCached<{ results: TmdbVideo[] }>(`${type}/${id}/videos`)).results;

// * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ where to watch;
interface Provider {
	provider_id: number;
	provider_name: string;
	logo_path: string;
}
type Offers = { link?: string } & Partial<
	Record<"flatrate" | "free" | "ads" | "rent" | "buy", Provider[]>
>;

const toProviders = (...lists: (Provider[] | undefined)[]) => {
	const byId = new Map(
		lists.flatMap((list) => list ?? []).map((one) => [one.provider_id, one])
	);
	return [...byId.values()].map(({ provider_name, logo_path }) => ({
		name: provider_name,
		logo_path,
	}));
};

export const getWatchProviders = (type: MediaType): RequestHandler => {
	return async (req, res) => {
		const id = tmdbIdOf(req);
		const country = req.query.country ?? "US";
		if (typeof country !== "string" || !/^[A-Z]{2}$/.test(country)) {
			throw new BadRequestError("Invalid country");
		}
		const { results } = await tmdbCached<{ results: Record<string, Offers> }>(
			`${type}/${id}/watch/providers`
		);
		const offers = results[country] ?? {};
		res.status(200).json({
			country,
			link: offers.link ?? null,
			stream: toProviders(offers.flatrate, offers.free, offers.ads),
			rent: toProviders(offers.rent),
			buy: toProviders(offers.buy),
		});
	};
};

export const movieGetReqConvert = (PATH: string): RequestHandler => {
	return async (req, res) => {
		const params = Object.fromEntries(
			Object.entries(req.query).filter(
				([, value]) => typeof value === "string"
			)
		);
		const result = await tmdbGet(PATH, params);

		logger.info(loggerInfo(`getMovie/${PATH}`, 200));
		res.status(200).json(result);
	};
};

export const getById = (type: MediaType): RequestHandler => {
	return async (req, res) => {
		const id = req.params.id;
		if (!isTmdbId(id)) {
			logger.error(
				loggerErr(`getById/${type}`, 400, `Invalid ${type} ID`)
			);
			res.status(400).json({ message: `Invalid ${type} ID` });
			return;
		}
		const result = await tmdbGet(`${type}/${id}`);

		logger.info(loggerInfo(`getById/${type}`, 200));
		res.status(200).json(result);
	};
};

export const getDetails = (type: MediaType, PATH: string): RequestHandler => {
	return async (req, res) => {
		const id = req.params.id;
		if (!isTmdbId(id)) {
			logger.error(
				loggerErr(
					`getDetails/${type}/${PATH}`,
					400,
					`Invalid ${type} ID`
				)
			);
			res.status(400).json({ message: `Invalid ${type} ID` });
			return;
		}
		const result = await tmdbGet(`${type}/${id}/${PATH}`);

		logger.info(loggerInfo(`getDetails/${type}/${PATH}`, 200));
		res.status(200).json(result);
	};
};
