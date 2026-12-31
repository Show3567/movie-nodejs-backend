import logger, { loggerErr } from "../core/loggerConfig";
import { getTitle, getVideos, MediaType } from "../movies/movies.service";
import { searchYoutube } from "../youtube/youtube.service";

export interface Trailer {
	key: string;
	name: string;
	type: string;
	site: string;
	official: boolean;
}

const ORDER = ["Trailer", "Teaser"];
// official trailers first, then other trailers, teasers and everything else;
const rank = ({ type, official }: Trailer) => {
	const place = ORDER.indexOf(type);
	return (place < 0 ? ORDER.length : place) * 2 + (official ? 0 : 1);
};

const words = (text: string) =>
	` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

const searchTrailers = async (type: MediaType, id: string) => {
	const { title, year } = await getTitle(type, id);
	if (!title) return [];
	const found = await searchYoutube(
		[title, year, type === "tv" ? "series" : "", "official trailer"]
			.filter(Boolean)
			.join(" "),
		10
	);
	// YouTube always finds something, so check that it is about this title;
	return found
		.filter(
			({ name }) =>
				words(name).includes(words(title)) && /trailer|teaser/i.test(name)
		)
		.slice(0, 3)
		.map(
			({ key, name }): Trailer => ({
				key,
				name,
				type: "Trailer",
				site: "YouTube",
				official: false,
			})
		);
};

export const getTrailers = async (type: MediaType, id: string) => {
	const videos = (await getVideos(type, id))
		.filter(({ site }) => site === "YouTube") // the player only plays these;
		.sort((a, b) => rank(a) - rank(b));
	if (videos.some((video) => ORDER.includes(video.type))) return videos;

	try {
		return [...(await searchTrailers(type, id)), ...videos];
	} catch (err) {
		logger.error(loggerErr("getTrailers", 500, (err as Error).message));
		return videos;
	}
};
