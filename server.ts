import express from "express";//nodejs標準後端controller，其自稱middleWare
import mongoose from "mongoose";//用來連接mLab online mongoDB

import Time from "./time";//time pool db
import Records from "./records";//lottery db

const app=express();//express initialize
const router=express.Router();//感覺多此一舉的東西，但影響不大就留著吧

import schedule from 'node-schedule';//每天routine做事

//可以await fs.readFile，再return get到的值，原本的fs.readFile是asynchronous
import {promisify} from 'util';
import fs from 'fs';
const readFile=promisify(fs.readFile);
//可以await fs.readFile，再return get到的值，原本的fs.readFile是asynchronous

let alarm="07:00";//全域鬧鐘預設值

function errorMessage(error:unknown):string{
	return error instanceof Error?error.message:String(error);
}

/******************** YouTube Data API ********************/
// This only reads a public channel's uploads playlist, so a restricted
// YouTube Data API v3 key is enough; no OAuth client or user token is needed.
import {google} from 'googleapis';

//get channel再get videoIds，傳回前端.map show每個紀錄片
async function getYoutube():Promise<(string|null|undefined)[]>{
	if(!process.env.YOUTUBE_API_KEY){
		throw new Error('YOUTUBE_API_KEY is not set.');
	}
	const service=google.youtube({version:'v3', auth:process.env.YOUTUBE_API_KEY});
	const channelRes=await service.channels.list({part:['contentDetails'], id:['UCpnZDChii8ilPTOec5BF7Kg']});
	const channels=channelRes.data.items||[];
	if(channels.length===0) throw new Error('No channel found.');
	const playlistRes=await service.playlistItems.list({
		part:['snippet'],
		playlistId:channels[0].contentDetails?.relatedPlaylists?.uploads,
		maxResults:31
	});
	const videos=playlistRes.data.items||[];
	if(videos.length===0) throw new Error('No video found.');
	videos.sort((a,b)=>new Date(b.snippet?.publishedAt??0).getTime()-new Date(a.snippet?.publishedAt??0).getTime());
	return videos.map(e=>e.snippet?.resourceId?.videoId);
}
/* YouTube Data API ********************/


// MongoDB connection string comes from the environment only.

//connect
if(process.env.MONGODB_URI){
	mongoose.connect(process.env.MONGODB_URI).catch((error:unknown)=>console.error("MongoDB connection error:", error));
}else{
	console.error("MONGODB_URI is not set; skipping database connection.");
}
let db=mongoose.connection;
db.once("open", ()=>console.log("connected to the database"));
db.on("error", console.error.bind(console, "MongoDB connection error:"));
//connect

// (optional) only made for logging and
// parses the request body to be a readable json format
//不懂
app.use(express.json());
app.use(express.urlencoded({extended:false}));
//不懂

//前端能從網址公開取得的靜態檔
app.use(express.static("./client/build/"));

//前端fetch get時間池
router.get("/getTime", async (req, res)=>{
	try{
		const data=await Time.find();
		return res.json({success:true, data:data});
	}catch(err){
		return res.json({success:false, error:errorMessage(err)});
	}
});
//get youtube videoIds
router.get("/getYoutube", (req, res)=>{
	return getYoutube()
	.then(videoIds=>res.json({success:true, videoIds}))
	.catch(error=>{
		console.log("server.router.getYoutube:", error);
		return res.status(500).json({success:false, error:errorMessage(error)});
	});
});
//get live videoId (API key stays server-side)
router.get("/getLive", async (req, res)=>{
	try{
		if(!process.env.YOUTUBE_API_KEY) throw new Error('YOUTUBE_API_KEY is not set.');
		const service=google.youtube({version:'v3', auth:process.env.YOUTUBE_API_KEY});
		const searchRes=await service.search.list({part:['snippet'], channelId:'UCpnZDChii8ilPTOec5BF7Kg', eventType:'live', type:['video']});
		const items=searchRes.data.items||[];
		return res.json({success:true, liveId:items.length>0?items[0].id?.videoId??null:null});
	}catch(error){
		console.log("server.router.getLive:", error);
		return res.status(500).json({success:false, error:errorMessage(error)});
	}
});
//get全域alarm變數
router.get("/getAlarm", (req, res)=>{
	return res.json({success:true, alarm});
});
//記錄頁get抽獎紀錄檔，全部讀檔後promise才回傳
router.get("/getRecords", (req, res)=>{
	let dirName="records";
	fs.readdir(dirName, async (err, fileNames)=>{
		/*if(err){
			console.log("server.getRecords.readdir:", err);
			return;
		}*/

		if(fileNames===undefined){
			fileNames=[];
		}

		return res.json(
			await Promise.all(fileNames.map(fileName=>
				readFile(dirName+"/"+fileName, "utf8")
				.then(content=>({fileName, content}))
				.catch((error:unknown)=>console.log("server.getRecords.readFile", error))
			))
			.then(files=>files)
			.catch((error:unknown)=>console.log("server.getRecords.Promise.all", error))
		);
	});
});
//get mLab online mongoDB抽獎紀錄
router.get("/getRecordsOnline", async (req, res)=>{
	try{
		const data=await Records.find();
		return res.json({success:true, data:data});
	}catch(error){
		return res.json({success:false, error:errorMessage(error)});
	}
});

//insert new time document
router.post("/putTime", async (req, res)=>{
	try{
		const {time}=req.body;
		await new Time({time}).save();
		return res.json({success:true});
	}catch(err){
		return res.json({success:false, error:errorMessage(err)});
	}
});

//覺得很多餘的地方
app.use("/api", router);

//deploy的用法，package.json.scripts.start是heroku預設使用的開啟指令
//package.json.scripts.heroku-postbuild是push到heroku時執行的指令，主要是install and build前端
////還需要加入開發時免preBuild的code，並判斷是否為dev mode
app.get("/*", (req, res)=>{
	res.sendFile('index.html', {root:__dirname+'/client/build/'});
});

const port=process.env.PORT||5000;//express預設

//將後端連接到port上，前端就可以透過ip:port連接，買url就可以轉到此ip:port
app.listen(port, ()=>{
	console.log(`LISTENING ON PORT ${port}`);

	//node-schedule，每天23:59分執行取時間池、抽、存紀錄檔、刪時間池的動作
	schedule.scheduleJob('59 23 * * *', async ()=>{//second, minute, hour, day of month, month, day of week
		//取
		let times=await Time.find().catch((error:unknown)=>{console.log("server.listen.Time.find:", error); return [];});
		//抽
		if(times.length===0){//邊緣人沒人投票就預設7點鬧鐘
			alarm="07:00";
		}
		else{//隨機抽
			alarm=times[Math.floor(Math.random()*times.length)].time??alarm;
		}
		//寫
		let d=new Date();
		let year=d.getFullYear();
		let month=(d.getMonth()+1)<10?"0"+(d.getMonth()+1):d.getMonth()+1;
		let date=d.getDate()<10?"0"+d.getDate():String(d.getDate());
		let content=d+"\n";//紀錄檔第一行，Date全名
		content+="選到的時間："+alarm+"\n";//第二行中獎時間
		content+="所有的時間："+times.map(e=>e.time).join(", ")+"\n";//第三行獎金池

		//存mLab online mongoDB
		const existingRecords=await Records.find().catch((error:unknown)=>{console.log("server.listen.Records.find:", error); return [];});
		let dayOrder=existingRecords.length+1;//現實世界lize
		const records=new Records();//開始準備存
		records.title="Day "+dayOrder;//標題第幾天
		records.content=content;//內容如上
		await records.save();
		//存mLab online mongoDB

		//存檔案
		/*fs.readdir("records", (error, files)=>{//files count determine file name(Day order)
			if(error) throw error;
			fs.writeFile("./records/Day "+(files.length)+".txt", content, error=>{//寫檔
				if(error) throw error;
			});
		});*/
		//存檔案

		//刪
		await Time.deleteMany({});
	});//run everyday 23:59
	//node-schedule
});
