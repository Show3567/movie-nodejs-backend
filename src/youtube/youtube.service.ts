import "../core/evnConfig";
import { cached, fetchJson, HOUR, SourceError } from "../core/httpClient";

const YOUTUBE_URL = "https://www.googleapis.com/youtube/v3";
const MIN_SECONDS = 61; // leaves out most Shorts;
const PAGE_SIZE = 50; // the most YouTube gives at once;
export const MAX_VIDEOS = 200; // in a row, or for one search;

export interface YoutubeVideo {
	key: string;
	name: string;
	channel: string;
	thumbnail: string;
	publishedAt: string;
}

interface Snippet {
	title: string;
	channelTitle: string;
	publishedAt: string;
}
interface SearchItem {
	id: { videoId: string };
	snippet: Snippet;
}
interface VideoItem {
	id: string;
	snippet: Snippet;
	contentDetails: { duration?: string };
	status: { embeddable?: boolean };
}

interface Page<T> {
	items?: T[];
	nextPageToken?: string;
}
const youtubeGet = async <T>(
	path: string,
	params: Record<string, unknown>
): Promise<Page<T>> => {
	const key = process.env.YOUTUBE_KEY;
	if (!key) throw new SourceError("YouTube (YOUTUBE_KEY is not set)");

	return fetchJson<Page<T>>("YouTube", `${YOUTUBE_URL}/${path}`, {
		params,
		headers: { "X-goog-api-key": key },
	});
};

const ENTITIES: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
};
// search answers have html codes in their titles, the other lists don't;
const decode = (text: string) =>
	text.replace(/&(amp|lt|gt|quot|#39);/g, (code) => ENTITIES[code]);

const toVideo = (key: string, snippet: Snippet): YoutubeVideo => ({
	key,
	name: snippet.title,
	channel: snippet.channelTitle,
	// built from the id: always on i.ytimg.com, which the frontend allows;
	thumbnail: `https://i.ytimg.com/vi/${key}/mqdefault.jpg`,
	publishedAt: snippet.publishedAt,
});

// "PT1H2M3S" -> 3723. Live streams have "P0D" -> 0;
export const toSeconds = (duration = ""): number => {
	const [, d, h, m, s] =
		/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(duration) ??
		[];
	return (
		Number(d ?? 0) * 86400 +
		Number(h ?? 0) * 3600 +
		Number(m ?? 0) * 60 +
		Number(s ?? 0)
	);
};

const playable = (items: VideoItem[] = []) =>
	items
		.filter(
			({ status, contentDetails }) =>
				status.embeddable &&
				toSeconds(contentDetails.duration) >= MIN_SECONDS
		)
		.map(({ id, snippet }) => toVideo(id, snippet));

// Reads pages until there are enough videos. A new upload moves the others to
// the next page, so the same video can come twice.
const collect = async (
	limit: number,
	maxPages: number,
	load: (
		pageToken?: string
	) => Promise<{ videos: YoutubeVideo[]; next?: string }>
) => {
	const found = new Map<string, YoutubeVideo>();
	let token: string | undefined;
	for (let page = 0; page < maxPages && found.size < limit; page++) {
		const { videos, next } = await load(token);
		videos.forEach((video) => found.set(video.key, video));
		if (!next) break;
		token = next;
	}
	return [...found.values()].slice(0, limit);
};

const VIDEO_PARTS = "snippet,contentDetails,status";

// Only 100 searches a day are free, for all visitors together. Everything else
// has a limit of its own that is far larger, so prefer the lists below.
const searchPage = (query: string, size: number, pageToken?: string) =>
	cached(
		`youtube/search/${size}/${pageToken ?? ""}/${query.toLowerCase()}`,
		24 * HOUR,
		async () => {
			const { items = [], nextPageToken } = await youtubeGet<SearchItem>(
				"search",
				{
					part: "snippet",
					type: "video",
					videoEmbeddable: "true",
					safeSearch: "moderate",
					maxResults: size,
					q: query,
					pageToken,
				}
			);
			return {
				videos: items.map(({ id, snippet }) =>
					toVideo(id.videoId, { ...snippet, title: decode(snippet.title) })
				),
				next: nextPageToken,
			};
		}
	);

export const searchYoutube = async (query: string, limit: number) =>
	(await searchPage(query, limit)).videos;

export const MAX_SEARCH_PAGES = MAX_VIDEOS / PAGE_SIZE;

// Every page is one of the 100 searches. The pages before it are normally still
// remembered, and are only needed to find the next one.
export const searchYoutubePage = async (query: string, page: number) => {
	let result = await searchPage(query, PAGE_SIZE);
	for (let i = 1; i < page; i++) {
		if (!result.next) return { videos: [], hasMore: false };
		result = await searchPage(query, PAGE_SIZE, result.next);
	}
	const { videos, next } = result;
	return { videos, hasMore: !!next && page < MAX_SEARCH_PAGES };
};

// The playlist with all uploads of a channel has the channel's id, but starting
// with UU instead of UC.
// Many uploads are Shorts, so it takes more pages than the limit suggests.
export const getChannelVideos = (channelId: string, limit = MAX_VIDEOS) =>
	cached(`youtube/channel/${channelId}/${limit}`, 3 * HOUR, () =>
		collect(limit, 10, async (pageToken) => {
			const uploads = await youtubeGet<{ contentDetails: { videoId: string } }>(
				"playlistItems",
				{
					part: "contentDetails",
					playlistId: channelId.replace(/^UC/, "UU"),
					maxResults: PAGE_SIZE,
					pageToken,
				}
			);
			if (!uploads.items?.length) return { videos: [] };
			const { items } = await youtubeGet<VideoItem>("videos", {
				part: VIDEO_PARTS,
				id: uploads.items.map((item) => item.contentDetails.videoId).join(","),
			});
			return { videos: playable(items), next: uploads.nextPageToken };
		})
	);

const isMusicVideo = ({ name }: YoutubeVideo) =>
	/\bM\/?V\b|music video/i.test(name) &&
	!/teaser|behind|making|reaction/i.test(name);

// The newest music videos of several channels together. Record labels also
// upload teasers, interviews and vlogs, which are left out.
export const getMusicVideos = async (channelIds: string[], limit = MAX_VIDEOS) => {
	const results = await Promise.allSettled(
		channelIds.map((id) => getChannelVideos(id))
	);
	const loaded = results.flatMap((result) =>
		result.status === "fulfilled" ? [result.value] : []
	);
	if (!loaded.length) throw (results[0] as PromiseRejectedResult).reason;

	return loaded
		.flat()
		.filter(isMusicVideo)
		.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
		.slice(0, limit);
};

export const getPopularMusic = (limit = MAX_VIDEOS) =>
	cached(`youtube/music/${limit}`, 3 * HOUR, () =>
		collect(limit, 4, async (pageToken) => {
			const { items, nextPageToken } = await youtubeGet<VideoItem>("videos", {
				part: VIDEO_PARTS,
				chart: "mostPopular",
				regionCode: "US",
				videoCategoryId: "10", // Music;
				maxResults: PAGE_SIZE,
				pageToken,
			});
			return { videos: playable(items), next: nextPageToken };
		})
	);
