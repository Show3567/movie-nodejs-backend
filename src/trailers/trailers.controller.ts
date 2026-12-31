import express, { RequestHandler } from "express";
import passport from "passport";
import { MediaType, tmdbIdOf } from "../movies/movies.service";
import { getTrailers } from "./trailers.service";

const trailersRouter = express.Router();

const sendTrailers = (type: MediaType): RequestHandler => {
	return async (req, res) => {
		res.status(200).json({ results: await getTrailers(type, tmdbIdOf(req)) });
	};
};

/**
 * @swagger
 * /api/v1/{type}/{id}/trailers:
 *   get:
 *     summary: Get the videos of a title, best trailer first
 *     description: From TMDB. Searches YouTube when TMDB has no trailer.
 *     tags: [Trailers]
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
 *         description: TMDB ID
 *     responses:
 *       200:
 *         description: YouTube videos
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
for (const type of ["movie", "tv"] as const) {
	trailersRouter
		.route(`/${type}/:id/trailers`)
		.get(passport.authenticate("jwt", { session: false }), sendTrailers(type));
}

export default trailersRouter;
