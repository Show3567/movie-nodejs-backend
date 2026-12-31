import "../core/evnConfig";
import { cached, fetchJson, HOUR, SourceError } from "../core/httpClient";
import { getExternalIds, MediaType } from "../movies/movies.service";

const OMDB_URL = "https://www.omdbapi.com/";

interface OmdbTitle {
	Response: "True" | "False";
	Error?: string;
	Ratings?: { Source: string; Value: string }[];
}
export interface Rating {
	source: string;
	value: string;
}

const getOmdbRatings = async (imdbId: string): Promise<Rating[]> => {
	const apikey = process.env.OMDB_KEY;
	if (!apikey) throw new SourceError("OMDb (OMDB_KEY is not set)");

	const title = await fetchJson<OmdbTitle>("OMDb", OMDB_URL, {
		params: { i: imdbId, apikey },
	});
	// OMDb also answers 200 when it has no such title;
	if (title.Response === "False" && /limit/i.test(title.Error ?? "")) {
		throw new SourceError("OMDb (daily limit)");
	}
	return (title.Ratings ?? []).map(({ Source, Value }) => ({
		source: Source === "Internet Movie Database" ? "IMDb" : Source,
		value: Value,
	}));
};

export const getRatings = async (type: MediaType, id: string) => {
	const { imdb_id } = await getExternalIds(type, id);
	if (!imdb_id) return { imdbId: null, ratings: [] };

	const ratings = await cached(`omdb/${imdb_id}`, 24 * HOUR, () =>
		getOmdbRatings(imdb_id)
	);
	return { imdbId: imdb_id, ratings };
};
