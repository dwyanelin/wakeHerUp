// Smoke-check the public YouTube Data API access used by server.ts.
// Usage: YOUTUBE_API_KEY=... node quickstart.js
// Restrict the key to the YouTube Data API v3 in Google Cloud Console.
import {google} from 'googleapis';

async function main(){
	if(!process.env.YOUTUBE_API_KEY){
		throw new Error('YOUTUBE_API_KEY is not set.');
	}
	const service=google.youtube({version:'v3', auth:process.env.YOUTUBE_API_KEY});
	const channelRes=await service.channels.list({
		part:['contentDetails'],
		id:['UCpnZDChii8ilPTOec5BF7Kg']
	});
	const channel=(channelRes.data.items||[])[0];
	if(!channel) throw new Error('No channel found.');
	const playlistId=channel.contentDetails?.relatedPlaylists?.uploads;
	const videosRes=await service.playlistItems.list({
		part:['snippet'],
		playlistId,
		maxResults:5
	});
	for(const item of videosRes.data.items||[]){
		console.log(item.snippet?.resourceId?.videoId, item.snippet?.title);
	}
}

main().catch((error:unknown)=>{
	console.error(error instanceof Error?error.message:error);
	process.exitCode=1;
});
