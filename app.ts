import axios from 'axios';
import cors from 'cors';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import 'express-async-errors';
import morgan from 'morgan';
import { connectDB } from './src/database';
import Location from './src/models/Location';
import { setupSwagger } from './swagger.config';

//#region App Setup
const app = express();

connectDB();

dotenv.config({
  path: './.env',
});
const PORT = process.env.PORT || 5000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

app.use(express.json());
app.use(
  express.urlencoded({
    extended: true,
  }),
);
app.use(cors());
app.use(morgan('dev'));
setupSwagger(app, BASE_URL);

//#endregion App Setup

//#region Code here
console.log('Hello world');
//#endregion

//#region Location Search API
/**
 * @swagger
 * /api/locations:
 *   post:
 *     summary: Add a new location
 *     description: Adds a new location to the database.
 *     tags: [Locations]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - address
 *               - latitude
 *               - longitude
 *             properties:
 *               name:
 *                 type: string
 *                 example: "Eiffel Tower"
 *               address:
 *                 type: string
 *                 example: "Champ de Mars, 5 Avenue Anatole France, 75007 Paris, France"
 *               latitude:
 *                 type: number
 *                 format: float
 *                 example: 48.8584
 *               longitude:
 *                 type: number
 *                 format: float
 *                 example: 2.2945
 *     responses:
 *       '201':
 *         description: Location added successfully.
 *       '400':
 *         description: Invalid input.
 *       '500':
 *         description: Server error.
 */
app.post('/api/locations', async (req: Request, res: Response) => {
  const { name, address, latitude, longitude } = req.body;

  if (!name || !address || !latitude || !longitude) {
    return res
      .status(400)
      .json({ message: 'Missing required fields: name, address, latitude, longitude' });
  }

  try {
    const newLocation = new Location({
      name,
      address,
      location: {
        type: 'Point',
        coordinates: [longitude, latitude], // MongoDB stores as [longitude, latitude]
      },
    });
    await newLocation.save();
    res.status(201).json(newLocation);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

/**
 * @swagger
 * /api/locations/search:
 *   get:
 *     summary: Search for locations near a point
 *     description: Returns locations within a specified radius of a given latitude and longitude.
 *     tags: [Locations]
 *     parameters:
 *       - in: query
 *         name: latitude
 *         schema:
 *           type: number
 *           format: float
 *         required: true
 *         description: The latitude of the center point for the search.
 *         example: 48.8584
 *       - in: query
 *         name: longitude
 *         schema:
 *           type: number
 *           format: float
 *         required: true
 *         description: The longitude of the center point for the search.
 *         example: 2.2945
 *       - in: query
 *         name: radius
 *         schema:
 *           type: number
 *           format: float
 *         required: true
 *         description: The search radius in meters.
 *         example: 1000
 *     responses:
 *       '200':
 *         description: A list of locations found within the radius.
 *       '400':
 *         description: Invalid input.
 *       '500':
 *         description: Server error.
 */
app.get('/api/locations/search', async (req: Request, res: Response) => {
  const { latitude, longitude, radius } = req.query;

  if (!latitude || !longitude || !radius) {
    return res
      .status(400)
      .json({ message: 'Missing required query parameters: latitude, longitude, radius' });
  }

  try {
    const locations = await Location.find({
      location: {
        $nearSphere: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(longitude as string), parseFloat(latitude as string)],
          },
          $maxDistance: parseFloat(radius as string),
        },
      },
    });
    res.status(200).json(locations);
  } catch (error: any) {
    console.log(error);
    res.status(500).json({ message: error.message });
  }
});
//#endregion

//#region Server Setup

//#region Server Setup

/**
 * @swagger
 * /api:
 *   get:
 *     summary: Call a demo external API (httpbin.org)
 *     description: Returns an object containing demo content
 *     tags: [Default]
 *     responses:
 *       '200':
 *         description: Successful.
 *       '400':
 *         description: Bad request.
 */
app.get('/api', async (req: Request, res: Response) => {
  try {
    const result = await axios.get('https://httpbin.org');
    return res.send({
      message: 'Demo API called (httpbin.org)',
      data: result.status,
    });
  } catch (error: any) {
    console.error('Error calling external API:', error.message);
    return res.status(500).send({
      error: 'Failed to call external API',
    });
  }
});

/**
 * @swagger
 * /:
 *   get:
 *     summary: API Health check
 *     description: Returns an object containing demo content
 *     tags: [Default]
 *     responses:
 *       '200':
 *         description: Successful.
 *       '400':
 *         description: Bad request.
 */
app.get('/', (req: Request, res: Response) => {
  return res.send({
    message: 'API is Live!',
  });
});

/**
 * @swagger
 * /obviously/this/route/cant/exist:
 *   get:
 *     summary: API 404 Response
 *     description: Returns a non-crashing result when you try to run a route that doesn't exist
 *     tags: [Default]
 *     responses:
 *       '404':
 *         description: Route not found
 */
app.use((req: Request, res: Response) => {
  return res.status(404).json({
    success: false,
    message: 'API route does not exist',
  });
});

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  // throw Error('This is a sample error');
  console.log(`${'\x1b[31m'}`); // start color red
  console.log(`${err.message}`);
  console.log(`${'\x1b][0m]'}`); //stop color

  return res.status(500).send({
    success: false,
    status: 500,
    message: err.message,
  });
});

app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
});

// (for render services) Keep the API awake by pinging it periodically
// setInterval(pingSelf(BASE_URL), 600000);

//#endregion
