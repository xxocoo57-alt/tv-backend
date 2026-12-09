import express from "express";
import cors from "cors";
import "dotenv/config";
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL)
  throw new Error("DATABASE_URL is missing. Add it to tv-backend/.env");
const sql = neon(process.env.DATABASE_URL);
const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(
  cors({
    origin: ["https://tv-frontend-seven.vercel.app" || "http://localhost:3000"],
  }),
);
app.use(express.json());

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
function safeEpisode(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : fallback;
}
function handleError(res, error, message) {
  console.error(message, error);
  return res.status(500).json({ error: message });
}
const movieColumns = sql`id, title, status, episode, profile_id AS "profileId"`;
const allowedStatuses = [
  "watching",
  "planned",
  "paused",
  "completed",
  "dropped",
];

app.get("/health", (_req, res) => res.json({ ok: true }));
app.get("/profiles", async (_req, res) => {
  try {
    const rows =
      await sql`SELECT id, display_name AS "displayName" FROM profiles ORDER BY id`;
    res.json(rows);
  } catch (error) {
    handleError(res, error, "Failed to fetch profiles");
  }
});
app.get("/movies", async (req, res) => {
  try {
    const profileId =
      req.query.profileId == null ? null : parseId(req.query.profileId);
    if (req.query.profileId != null && !profileId)
      return res.status(400).json({ error: "Invalid profileId" });
    const rows = profileId
      ? await sql`SELECT id, title, status, episode, profile_id AS "profileId" FROM movies WHERE profile_id = ${profileId} ORDER BY id DESC`
      : await sql`SELECT id, title, status, episode, profile_id AS "profileId" FROM movies ORDER BY id DESC`;
    res.json(rows);
  } catch (error) {
    handleError(res, error, "Failed to fetch movies");
  }
});
app.post("/movies", async (req, res) => {
  try {
    const title = String(req.body?.title || "").trim();
    const profileId = parseId(req.body?.profileId);
    const status = String(req.body?.status || "watching").trim();
    const episode = safeEpisode(req.body?.episode, 0);
    if (!title)
      return res.status(400).json({ error: "Movie title is required" });
    if (!profileId)
      return res.status(400).json({ error: "A valid profileId is required" });
    if (!allowedStatuses.includes(status))
      return res.status(400).json({ error: "Invalid status" });
    const rows =
      await sql`INSERT INTO movies (title, status, episode, profile_id) VALUES (${title}, ${status}, ${episode}, ${profileId}) RETURNING id, title, status, episode, profile_id AS "profileId"`;
    res.status(201).json(rows[0]);
  } catch (error) {
    if (error?.code === "23503")
      return res.status(400).json({ error: "Selected profile does not exist" });
    handleError(res, error, "Failed to create movie");
  }
});
async function updateMovie(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid movie id" });
    const currentRows =
      await sql`SELECT id, title, status, episode, profile_id FROM movies WHERE id = ${id}`;
    if (!currentRows.length)
      return res.status(404).json({ error: "Movie not found" });
    const current = currentRows[0],
      body = req.body || {};
    const title =
      body.title === undefined ? current.title : String(body.title).trim();
    const status =
      body.status === undefined ? current.status : String(body.status).trim();
    const episode =
      body.episode === undefined
        ? safeEpisode(current.episode, 0)
        : safeEpisode(body.episode, -1);
    const profileId =
      body.profileId === undefined
        ? current.profile_id
        : parseId(body.profileId);
    if (!title)
      return res.status(400).json({ error: "Movie title cannot be empty" });
    if (episode < 0)
      return res.status(400).json({ error: "Episode must be zero or greater" });
    if (!profileId)
      return res.status(400).json({ error: "A valid profileId is required" });
    if (!allowedStatuses.includes(status))
      return res.status(400).json({ error: "Invalid status" });
    const rows =
      await sql`UPDATE movies SET title = ${title}, status = ${status}, episode = ${episode}, profile_id = ${profileId} WHERE id = ${id} RETURNING id, title, status, episode, profile_id AS "profileId"`;
    res.json(rows[0]);
  } catch (error) {
    if (error?.code === "23503")
      return res.status(400).json({ error: "Selected profile does not exist" });
    handleError(res, error, "Failed to update movie");
  }
}
app.patch("/movies/:id", updateMovie);
app.put("/movies/:id", updateMovie);
app.delete("/movies/:id", async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid movie id" });
    const rows =
      await sql`DELETE FROM movies WHERE id = ${id} RETURNING id, title, status, episode, profile_id AS "profileId"`;
    if (!rows.length) return res.status(404).json({ error: "Movie not found" });
    res.json({ success: true, movie: rows[0] });
  } catch (error) {
    handleError(res, error, "Failed to delete movie");
  }
});
app.listen(PORT, () =>
  console.log(`TV backend is running at http://localhost:${PORT}`),
);
