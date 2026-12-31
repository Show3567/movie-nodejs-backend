import express from "express";
import passport from "passport";
import {
	getDetails,
	getById,
	getWatchProviders,
	movieGetReqConvert,
} from "./movies.service";

const movieRouter = express.Router();

/**
 * @swagger
 * /api/v1/discover/movie:
 *   get:
 *     summary: Discover movies
 *     tags: [Movies]
 *     responses:
 *       200:
 *         description: A list of discovered movies
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/discover/movie")
	.get(
		passport.authenticate("jwt", { session: false }),
		movieGetReqConvert("discover/movie")
	);
/**
 * @swagger
 * /api/v1/search/movie:
 *   get:
 *     summary: Search for movies
 *     tags: [Movies]
 *     responses:
 *       200:
 *         description: A list of movies matching the search criteria
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/search/movie")
	.get(
		passport.authenticate("jwt", { session: false }),
		movieGetReqConvert("search/movie")
	);
/**
 * @swagger
 * /api/v1/movie/{id}:
 *   get:
 *     summary: Get movie by ID
 *     tags: [Movies]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Movie ID
 *     responses:
 *       200:
 *         description: A movie object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/movie/:id")
	.get(
		passport.authenticate("jwt", { session: false }),
		getById("movie")
	);
/**
 * @swagger
 * /api/v1/movie/{id}/credits:
 *   get:
 *     summary: Get movie credits by ID
 *     tags: [Movies]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Movie ID
 *     responses:
 *       200:
 *         description: Movie credits
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/movie/:id/credits")
	.get(
		passport.authenticate("jwt", { session: false }),
		getDetails("movie", "credits")
	);
/**
 * @swagger
 * /api/v1/movie/{id}/images:
 *   get:
 *     summary: Get movie images by ID
 *     tags: [Movies]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Movie ID
 *     responses:
 *       200:
 *         description: Movie images
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/movie/:id/images")
	.get(
		passport.authenticate("jwt", { session: false }),
		getDetails("movie", "images")
	);
/**
 * @swagger
 * /api/v1/movie/{id}/videos:
 *   get:
 *     summary: Get movie videos by ID
 *     tags: [Movies]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Movie ID
 *     responses:
 *       200:
 *         description: Movie videos
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/movie/:id/videos")
	.get(
		passport.authenticate("jwt", { session: false }),
		getDetails("movie", "videos")
	);
/**
 * @swagger
 * /api/v1/discover/tv:
 *   get:
 *     summary: Discover TV shows
 *     tags: [TV]
 *     responses:
 *       200:
 *         description: A page of TV shows
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/discover/tv")
	.get(
		passport.authenticate("jwt", { session: false }),
		movieGetReqConvert("discover/tv")
	);
/**
 * @swagger
 * /api/v1/search/tv:
 *   get:
 *     summary: Search for TV shows
 *     tags: [TV]
 *     parameters:
 *       - in: query
 *         name: query
 *         schema:
 *           type: string
 *         required: true
 *         description: Text to search for
 *     responses:
 *       200:
 *         description: A page of TV shows matching the search
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/search/tv")
	.get(
		passport.authenticate("jwt", { session: false }),
		movieGetReqConvert("search/tv")
	);
/**
 * @swagger
 * /api/v1/tv/{id}:
 *   get:
 *     summary: Get TV show by ID
 *     tags: [TV]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: TV show ID
 *     responses:
 *       200:
 *         description: A TV show object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/tv/:id")
	.get(
		passport.authenticate("jwt", { session: false }),
		getById("tv")
	);
/**
 * @swagger
 * /api/v1/tv/{id}/aggregate_credits:
 *   get:
 *     summary: Get the cast and crew of all seasons by TV show ID
 *     tags: [TV]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: TV show ID
 *     responses:
 *       200:
 *         description: TV show credits
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/tv/:id/aggregate_credits")
	.get(
		passport.authenticate("jwt", { session: false }),
		getDetails("tv", "aggregate_credits")
	);
/**
 * @swagger
 * /api/v1/tv/{id}/images:
 *   get:
 *     summary: Get TV show images by ID
 *     tags: [TV]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: TV show ID
 *     responses:
 *       200:
 *         description: TV show images
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/tv/:id/images")
	.get(
		passport.authenticate("jwt", { session: false }),
		getDetails("tv", "images")
	);
/**
 * @swagger
 * /api/v1/tv/{id}/videos:
 *   get:
 *     summary: Get TV show videos by ID
 *     tags: [TV]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: TV show ID
 *     responses:
 *       200:
 *         description: TV show videos
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
movieRouter
	.route("/tv/:id/videos")
	.get(
		passport.authenticate("jwt", { session: false }),
		getDetails("tv", "videos")
	);

/**
 * @swagger
 * /api/v1/{type}/{id}/watch-providers:
 *   get:
 *     summary: Get where to stream, rent or buy a title
 *     description: The data is from JustWatch, which must be credited on the page.
 *     tags: [Movies, TV]
 *     parameters:
 *       - in: path
 *         name: type
 *         schema:
 *           type: string
 *           enum: [movie, tv]
 *         required: true
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *       - in: query
 *         name: country
 *         schema:
 *           type: string
 *           default: US
 *         description: Two capital letters
 *     responses:
 *       200:
 *         description: Providers for that country
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
for (const type of ["movie", "tv"] as const) {
	movieRouter
		.route(`/${type}/:id/watch-providers`)
		.get(
			passport.authenticate("jwt", { session: false }),
			getWatchProviders(type)
		);
}

export default movieRouter;

// gateway, authservice, discoverservice, configservice, featureservices
