import express, { RequestHandler } from "express";
import passport from "passport";
import { MediaType, tmdbIdOf } from "../movies/movies.service";
import { getRatings } from "./ratings.service";

const ratingsRouter = express.Router();

const sendRatings = (type: MediaType): RequestHandler => {
	return async (req, res) => {
		res.status(200).json(await getRatings(type, tmdbIdOf(req)));
	};
};

/**
 * @swagger
 * /api/v1/{type}/{id}/ratings:
 *   get:
 *     summary: Get the IMDb, Rotten Tomatoes and Metacritic scores (from OMDb)
 *     tags: [Ratings]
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
 *         description: The scores; an empty list when there are none
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
for (const type of ["movie", "tv"] as const) {
	ratingsRouter
		.route(`/${type}/:id/ratings`)
		.get(passport.authenticate("jwt", { session: false }), sendRatings(type));
}

export default ratingsRouter;
