# wakeHerUp
Determine her wake up time.

## Environment variables

- `YOUTUBE_API_KEY`: a Google Cloud API key restricted to the YouTube Data
  API v3. The app only reads a public channel's uploads, so no OAuth client
  secret or user token is needed.
- `MONGODB_URI`: MongoDB connection string.
- `PORT`: optional, defaults to 5000.

Never commit credential files or real environment values.
