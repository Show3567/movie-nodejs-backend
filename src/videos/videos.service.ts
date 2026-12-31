import logger, { loggerErr } from "../core/loggerConfig";
import {
	getChannelVideos,
	getMusicVideos,
	getPopularMusic,
	searchYoutubePage,
	YoutubeVideo,
} from "../youtube/youtube.service";

interface Row {
	title: string;
	search?: string; // finds more of the same;
	load: () => Promise<YoutubeVideo[]>;
}
const channel = (title: string, id: string): Row => ({
	title,
	load: () => getChannelVideos(id),
});

// To add a row, take the channel id from YouTube: channel page > About > Share.
const ROWS: Row[] = [
	channel("New trailers", "UCi8e0iOVk1fEOogdfu4YgfA"), // Rotten Tomatoes Trailers;
	{ title: "Popular music videos", load: () => getPopularMusic() },
	{
		title: "K-pop",
		search: "k-pop",
		load: () =>
			getMusicVideos([
				"UC3IZKseVpdzPSBaWxBxundA", // HYBE LABELS;
				"UCEf_Bc-KVd7onSeifS3py9g", // SMTOWN;
				"UCaO6TYtlC8U5ttz62hTrZgg", // JYP Entertainment;
			]),
	},
	channel("Netflix", "UCWOA1ZGywLbqmigxE4Qlvuw"),
	channel("Marvel", "UCvC4D8onUfXzvjTOM-dBfEA"),
	channel("Warner Bros.", "UCjmJDM5pRKbUlVIzDYYWb6g"),
	channel("A24", "UCuPivVjnfNo4mb3Oog_frZg"),
];

// For just "k-pop", YouTube mostly finds Shorts and fan videos;
export const searchVideos = (query: string, page = 1) =>
	searchYoutubePage(
		/^k[\s-]?pop$/i.test(query) ? "k-pop official mv" : query,
		page
	);

// One broken channel must not take the whole page down;
export const getVideoRows = async () => {
	const results = await Promise.allSettled(ROWS.map(({ load }) => load()));
	const failed = results.filter(
		(result): result is PromiseRejectedResult => result.status === "rejected"
	);
	failed.forEach(({ reason }) =>
		logger.error(loggerErr("getVideoRows", 500, reason?.message))
	);
	if (failed.length === ROWS.length) throw failed[0].reason;

	return results.flatMap((result, i) =>
		result.status === "fulfilled" && result.value.length
			? [{ title: ROWS[i].title, search: ROWS[i].search, videos: result.value }]
			: []
	);
};
