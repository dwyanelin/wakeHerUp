// /backend/time.ts
import mongoose from "mongoose";
const Schema=mongoose.Schema;

export interface TimeDocument extends mongoose.Document{
	time?:string;
}

// this will be our data base's time structure
const TimeSchema=new Schema<TimeDocument>(
	{
		time:String
	},
	{ timestamps:true }
);

// export the new Schema so we could modify it using Node.js
export default mongoose.model<TimeDocument>("Time", TimeSchema);
