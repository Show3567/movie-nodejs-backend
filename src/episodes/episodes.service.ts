import { cached, fetchJson, HOUR, SourceError } from "../core/httpClient";
import { getExternalIds } from "../movies/movies.service";

const TVMAZE_URL = "https://api.tvmaze.com";

interface TvmazeShow {
	id: number;
	url: string;
}
interface TvmazeEpisode {
	season: number;
	number: number | null;
	name: string;
	airdate: string;
	runtime: number | null;
	summary: string | null;
}
export interface Season {
	season: number;
	episodes: {
		number: number | null;
		name: string;
		airdate: string;
		runtime: number | null;
		summary: string;
	}[];
}

const findShow = async (
	params: Record<string, unknown>
): Promise<TvmazeShow | null> => {
	try {
		return await fetchJson<TvmazeShow>("TVmaze", `${TVMAZE_URL}/lookup/shows`, {
			params,
		});
	} catch (err) {
		if (err instanceof SourceError && err.sourceStatus === 404) return null;
		throw err;
	}
};

const toText = (html: string | null) =>
	(html ?? "")
		.replace(/<[^>]*>/g, "")
		.replace(/&nbsp;/g, " ")
		.replace(/&amp;/g, "&")
		.trim();

export const toSeasons = (episodes: TvmazeEpisode[]): Season[] => {
	const seasons = new Map<number, Season>();
	for (const { season, number, name, airdate, runtime, summary } of episodes) {
		if (!seasons.has(season)) seasons.set(season, { season, episodes: [] });
		seasons.get(season)!.episodes.push({
			number,
			name,
			airdate,
			runtime,
			summary: toText(summary),
		});
	}
	return [...seasons.values()].sort((a, b) => a.season - b.season);
};

export const getEpisodes = (id: string) =>
	cached(`tvmaze/${id}`, 6 * HOUR, async () => {
		const { imdb_id, tvdb_id } = await getExternalIds("tv", id);
		const show =
			(imdb_id && (await findShow({ imdb: imdb_id }))) ||
			(tvdb_id && (await findShow({ thetvdb: tvdb_id }))) ||
			null;
		if (!show) return { url: null, seasons: [] };

		const episodes = await fetchJson<TvmazeEpisode[]>(
			"TVmaze",
			`${TVMAZE_URL}/shows/${show.id}/episodes`
		);
		// the license asks for a link back, so the page needs the url;
		return { url: show.url, seasons: toSeasons(episodes) };
	});
