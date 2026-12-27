import { RequestHandler } from "express";
import axios from "axios";
import "../core/evnConfig";
import logger, { loggerErr, loggerInfo } from "../core/loggerConfig";

const tmdbBaseUrl = process.env.TMDB_BASE_URL;
// const baseMovieImage = process.env.TMDB_BASE_MOVIE_IMG;
// const discoverTvPath = "discover/tv?";
const moviePath = "movie";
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

const isMovieId = (id: unknown): id is string =>
	typeof id === "string" && /^\d{1,10}$/.test(id);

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

export const getMovieById: RequestHandler = async (req, res) => {
	const id = req.params.id;
	if (!isMovieId(id)) {
		logger.error(loggerErr("getMovieById", 400, "Invalid movie ID"));
		res.status(400).json({ message: "Invalid movie ID" });
		return;
	}
	const result = await tmdbGet(`${moviePath}/${id}`);

	logger.info(loggerInfo(`getMovieById`, 200));
	res.status(200).json(result);
};

export const getDetails = (PATH: string): RequestHandler => {
	return async (req, res) => {
		const id = req.params.id;
		if (!isMovieId(id)) {
			logger.error(
				loggerErr(`getDetails/${PATH}`, 400, "Invalid movie ID")
			);
			res.status(400).json({ message: "Invalid movie ID" });
			return;
		}
		const result = await tmdbGet(`${moviePath}/${id}/${PATH}`);

		logger.info(loggerInfo(`getDetails/${PATH}`, 200));
		res.status(200).json(result);
	};
};
