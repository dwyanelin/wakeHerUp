var fs=require('fs');
var readline=require('readline');
var {google}=require('googleapis');
var OAuth2=google.auth.OAuth2;

// If modifying these scopes, delete your previously saved credentials
// at ~/.credentials/wakeHerUp.json
var SCOPES=['https://www.googleapis.com/auth/youtube.readonly'];
//var TOKEN_DIR=(process.env.HOME || process.env.HOMEPATH || process.env.USERPROFILE)+'/.credentials/';
//var TOKEN_PATH=TOKEN_DIR+'wakeHerUp.json';
var TOKEN_PATH=process.env.GOOGLE_TOKEN_PATH||'wakeHerUp.json'; // untracked local file, see .gitignore

// Load client secrets from a local file.
fs.readFile(process.env.GOOGLE_CLIENT_SECRET_PATH||'client_secret.json', function processClientSecrets(err, content){
	if(err){
		console.log('Error loading client secret file:'+err);
		return;
	}
	// Authorize a client with the loaded credentials, then call the YouTube API.
	authorize(JSON.parse(content), getChannel);
});

/**
 * Create an OAuth2 client with the given credentials, and then execute the
 * given callback function.
 *
 * @param {Object} credentials The authorization client credentials.
 * @param {function} callback The callback to call with the authorized client.
 */
function authorize(credentials, callback){
	var clientSecret=credentials.installed.client_secret;
	var clientId=credentials.installed.client_id;
	var redirectUrl=credentials.installed.redirect_uris[0];
	var oauth2Client=new OAuth2(clientId, clientSecret, redirectUrl);

	// Check if we have previously stored a token.
	fs.readFile(TOKEN_PATH, function(err, token){
		if(err){
			getNewToken(oauth2Client, callback);
		}
		else{
			oauth2Client.setCredentials(JSON.parse(token));
			callback(oauth2Client);
		}
	});
}

/**
 * Get and store new token after prompting for user authorization, and then
 * execute the given callback with the authorized OAuth2 client.
 *
 * @param {google.auth.OAuth2} oauth2Client The OAuth2 client to get token for.
 * @param {getEventsCallback} callback The callback to call with the authorized
 *		 client.
 */
function getNewToken(oauth2Client, callback){
	var authUrl=oauth2Client.generateAuthUrl({
		access_type:'offline',
		scope:SCOPES
	});
	console.log('Authorize this app by visiting this url:', authUrl);
	var rl=readline.createInterface({
		input:process.stdin,
		output:process.stdout
	});
	rl.question('Enter the code from that page here:', function(code){
		rl.close();
		oauth2Client.getToken(code).then(({tokens:token})=>{
			oauth2Client.setCredentials(token);
			storeToken(token);
			callback(oauth2Client);
		}).catch(err=>console.log('Error while trying to retrieve access token', err));
	});
}

/**
 * Store token to disk be used in later program executions.
 *
 * @param {Object} token The token to store to disk.
 */
function storeToken(token){
	/*try{
		fs.mkdirSync(TOKEN_DIR);
	}
	catch(err){
		if(err.code != 'EEXIST'){
			throw err;
		}
	}*/
	fs.writeFile(TOKEN_PATH, JSON.stringify(token), (err)=>{
		if(err) throw err;
		console.log('Token stored to '+TOKEN_PATH);
	});
	console.log('Token stored to '+TOKEN_PATH);
}

/**
 * Lists the names and IDs of up to 10 files.
 *
 * @param {google.auth.OAuth2} auth An authorized OAuth2 client.
 */
async function getChannel(auth){
	var service=google.youtube({version:'v3', auth:auth});
	try{
		const response=await service.channels.list({part:['contentDetails'], forUsername:'GoogleDevelopers'});
		var channels=response.data.items||[];
		if(channels.length===0){
			console.log('No channel found.');
			return;
		}
		console.log(channels);
		const playlistResponse=await service.playlistItems.list({
			part:['snippet'],
			playlistId:channels[0].contentDetails.relatedPlaylists.uploads,
			maxResults:50
		});
		var videos=playlistResponse.data.items||[];
		if(videos.length===0){
			console.log('No video found.');
			return;
		}
		videos.sort((a,b)=>new Date(b.snippet.publishedAt)-new Date(a.snippet.publishedAt));
		videos.forEach(e=>console.log(e.snippet.resourceId.videoId));
	}catch(err){
		console.log('The API returned an error:'+err);
	}
}
