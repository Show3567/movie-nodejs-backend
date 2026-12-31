import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import axios, { AxiosError } from "axios";

process.env.OMDB_KEY = "omdb-secret";
process.env.YOUTUBE_KEY = "youtube-secret";

import { cached, clearCache, fetchJson } from "./core/httpClient";
import { getEpisodes } from "./episodes/episodes.service";
import { getRatings } from "./ratings/ratings.service";
import { getTrailers } from "./trailers/trailers.service";
import { getVideoRows, searchVideos } from "./videos/videos.service";
import {
	getChannelVideos,
	getMusicVideos,
	toSeconds,
} from "./youtube/youtube.service";

type Answers = Record<string, unknown>;
let calls: string[] = [];

// answers by the end of the url; an Error is thrown;
const answer = (answers: Answers) =>
	mock.method(axios, "get", async (url: string) => {
		calls.push(url);
		const path = Object.keys(answers).find((end) => url.endsWith(end));
		if (!path) throw new Error(`unexpected request: ${url}`);
		const data = answers[path];
		if (data instanceof Error) throw data;
		return { data };
	});
const httpError = (status: number) =>
	new AxiosError("failed", "ERR", { params: { apikey: "omdb-secret" } } as any, null, {
		status,
	} as any);
const searches = () => calls.filter((url) => url.endsWith("/search")).length;

beforeEach(() => {
	calls = [];
	clearCache();
});
afterEach(() => mock.restoreAll());

test("cache: shares calls, expires, and forgets failures", async () => {
	let count = 0;
	const load = async () => ++count;
	assert.deepEqual(
		await Promise.all([cached("a", 1000, load), cached("a", 1000, load)]),
		[1, 1]
	);
	await cached("b", -1, load);
	assert.equal(await cached("b", 1000, load), 3);

	await assert.rejects(cached("c", 1000, () => Promise.reject(new Error("x"))));
	assert.equal(await cached("c", 1000, load), 4);
});

test("errors of other APIs don't contain the key", async () => {
	answer({ "/x": httpError(401) });
	await assert.rejects(fetchJson("OMDb", "https://omdb/x"), (err: any) => {
		assert.equal(err.sourceStatus, 401);
		assert.equal(err.statusCode, 500);
		assert.ok(!(JSON.stringify(err) + err.message).includes("secret"));
		return true;
	});
});

test("ratings: found by IMDb id, only once per title", async () => {
	answer({
		"movie/1/external_ids": { imdb_id: "tt1" },
		"omdbapi.com/": {
			Response: "True",
			Ratings: [{ Source: "Internet Movie Database", Value: "7.6/10" }],
		},
	});
	const expected = {
		imdbId: "tt1",
		ratings: [{ source: "IMDb", value: "7.6/10" }],
	};
	assert.deepEqual(await getRatings("movie", "1"), expected);
	assert.deepEqual(await getRatings("movie", "1"), expected);
	assert.equal(calls.length, 2);
});

test("ratings: none without an IMDb id or an OMDb entry", async () => {
	answer({
		"tv/1/external_ids": { imdb_id: null },
		"tv/2/external_ids": { imdb_id: "tt2" },
		"omdbapi.com/": { Response: "False", Error: "Error getting data." },
	});
	assert.deepEqual((await getRatings("tv", "1")).ratings, []);
	assert.deepEqual((await getRatings("tv", "2")).ratings, []);
});

const video = (key: string, type: string, official = true, site = "YouTube") => ({
	key,
	type,
	official,
	site,
	name: key,
});

test("trailers: best first, and no search when TMDB has one", async () => {
	answer({
		"movie/1/videos": {
			results: [
				video("clip", "Clip"),
				video("teaser", "Teaser"),
				video("fan", "Trailer", false),
				video("vimeo", "Trailer", true, "Vimeo"),
				video("best", "Trailer"),
			],
		},
	});
	const keys = (await getTrailers("movie", "1")).map(({ key }) => key);
	assert.deepEqual(keys, ["best", "fan", "teaser", "clip"]);
	assert.equal(searches(), 0);
});

const found = (videoId: string, title: string) => ({
	id: { videoId },
	snippet: { title, channelTitle: "c", publishedAt: "" },
});

test("trailers: searches YouTube and skips results about something else", async () => {
	answer({
		"movie/1/videos": { results: [video("clip", "Clip")] },
		"movie/1": { title: "Tom & Jerry", release_date: "2021-02-11" },
		"/search": {
			items: [
				found("other", "Jerry Official Trailer"),
				found("right", "TOM &amp; JERRY - Official Trailer"),
				found("review", "Tom &amp; Jerry review"),
			],
		},
	});
	const keys = (await getTrailers("movie", "1")).map(({ key }) => key);
	assert.deepEqual(keys, ["right", "clip"]);
});

test("trailers: keeps the TMDB videos when YouTube fails", async () => {
	answer({
		"movie/1/videos": { results: [video("clip", "Clip")] },
		"movie/1": { title: "X" },
		"/search": httpError(403),
	});
	assert.equal((await getTrailers("movie", "1")).length, 1);
});

test("episodes: falls back to the TVDB id, groups by season, plain text", async () => {
	let lookups = 0;
	mock.method(axios, "get", async (url: string, { params }: any) => {
		if (url.endsWith("external_ids")) {
			return { data: { imdb_id: "tt1", tvdb_id: 5 } };
		}
		if (url.endsWith("/lookup/shows")) {
			lookups++;
			if (params.imdb) throw httpError(404);
			return { data: { id: 9, url: "https://tvmaze/9" } };
		}
		assert.ok(url.endsWith("/shows/9/episodes"));
		const episode = { name: "n", airdate: "", runtime: 1 };
		return {
			data: [
				{ ...episode, season: 2, number: 1, summary: null },
				{ ...episode, season: 1, number: 1, summary: "<p>A &amp; <b>B</b></p>" },
			],
		};
	});
	const { url, seasons } = await getEpisodes("1");
	assert.equal(lookups, 2);
	assert.equal(url, "https://tvmaze/9");
	assert.deepEqual(
		seasons.map(({ season }) => season),
		[1, 2]
	);
	assert.equal(seasons[0].episodes[0].summary, "A & B");
});

const listed = (id: string, duration: string, embeddable = true) => ({
	id,
	snippet: { title: id, channelTitle: "c", publishedAt: "" },
	contentDetails: { duration },
	status: { embeddable },
});

test("videos: no Shorts or blocked videos, and failed rows are left out", async () => {
	answer({
		"/playlistItems": httpError(404),
		"/videos": {
			items: [
				listed("ok", "PT2M10S"),
				listed("short", "PT30S"),
				listed("blocked", "PT3M", false),
			],
		},
	});
	const rows = await getVideoRows();
	assert.equal(rows.length, 1);
	assert.deepEqual(
		rows[0].videos.map(({ key }) => key),
		["ok"]
	);
	assert.equal(searches(), 0);
});

test("videos: fails when every row fails", async () => {
	answer({ "/playlistItems": httpError(403), "/videos": httpError(403) });
	await assert.rejects(getVideoRows());
});

test("music videos: newest first, no teasers, one channel may fail", async () => {
	const item = (id: string, title: string, publishedAt: string) => ({
		...listed(id, "PT3M"),
		snippet: { title, channelTitle: "c", publishedAt },
	});
	mock.method(axios, "get", async (url: string, { params }: any) => {
		if (url.endsWith("/playlistItems")) {
			if (params.playlistId === "UUbroken") throw httpError(404);
			return {
				data: { items: [{ contentDetails: { videoId: params.playlistId } }] },
			};
		}
		return {
			data: {
				items:
					params.id === "UUone"
						? [
								item("old", "A 'X' MV", "2026-01-01"),
								item("teaser", "A 'X' MV Teaser", "2026-03-01"),
								item("vlog", "A vlog", "2026-03-01"),
						  ]
						: [item("new", "B 'Y' M/V", "2026-02-01")],
			},
		};
	});
	const videos = await getMusicVideos(["UCbroken", "UCone", "UCtwo"]);
	assert.deepEqual(
		videos.map(({ key }) => key),
		["new", "old"]
	);
});

test("search: every way to write k-pop is one search for music videos", async () => {
	const queries: string[] = [];
	mock.method(axios, "get", async (_url: string, { params }: any) => {
		queries.push(params.q);
		return { data: { items: [] } };
	});
	for (const q of ["k-pop", "KPOP", "k pop", "kpop dance"]) await searchVideos(q);
	assert.deepEqual(queries, ["k-pop official mv", "kpop dance"]);
});

test("channel: reads pages up to the limit, each video once", async () => {
	let page = 0;
	mock.method(axios, "get", async (url: string, { params }: any) => {
		if (url.endsWith("/playlistItems")) {
			assert.equal(params.pageToken, page ? `p${page}` : undefined);
			// the last video of a page is also the first one of the next
			const items = Array.from({ length: 50 }, (_, i) => ({
				contentDetails: { videoId: `v${page * 49 + i}` },
			}));
			return { data: { items, nextPageToken: `p${++page}` } };
		}
		return {
			data: { items: params.id.split(",").map((id: string) => listed(id, "PT3M")) },
		};
	});
	const videos = await getChannelVideos("UCx");
	assert.equal(videos.length, 200);
	assert.equal(new Set(videos.map(({ key }) => key)).size, 200);
	assert.equal(page, 5);
});

test("search: 50 at a time up to 200, and every page only once", async () => {
	let count = 0;
	mock.method(axios, "get", async (_url: string, { params }: any) => {
		count++;
		const page = Number(params.pageToken ?? 1);
		return {
			data: { items: [found(`v${page}`, "t")], nextPageToken: `${page + 1}` },
		};
	});
	assert.equal((await searchVideos("x")).hasMore, true);
	assert.equal((await searchVideos("x", 2)).videos[0].key, "v2");
	assert.equal(count, 2);
	const last = await searchVideos("x", 4);
	assert.equal(last.videos[0].key, "v4");
	assert.equal(last.hasMore, false);
	assert.equal(count, 4);
});

test("durations", () => {
	assert.equal(toSeconds("PT1H2M3S"), 3723);
	assert.equal(toSeconds("P1DT1S"), 86401);
	assert.equal(toSeconds("P0D"), 0);
	assert.equal(toSeconds(undefined), 0);
});
