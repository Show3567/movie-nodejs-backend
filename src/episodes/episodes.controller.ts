import express from "express";
import passport from "passport";
import { tmdbIdOf } from "../movies/movies.service";
import { getEpisodes } from "./episodes.service";

const episodesRouter = express.Router();

/**
 * @swagger
 * /api/v1/tv/{id}/episodes:
 *   get:
 *     summary: Get the episodes of a TV show by season (from TVmaze)
 *     tags: [TV]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: TMDB ID
 *     responses:
 *       200:
 *         description: The seasons; an empty list when TVmaze doesn't know the show
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
episodesRouter
	.route("/tv/:id/episodes")
	.get(passport.authenticate("jwt", { session: false }), async (req, res) => {
		res.status(200).json(await getEpisodes(tmdbIdOf(req)));
	});

export default episodesRouter;
