// /backend/records.ts
import mongoose from "mongoose";
const Schema=mongoose.Schema;

export interface RecordsDocument extends mongoose.Document{
	title?:string;
	content?:string;
}

// this will be our data base's records structure
const RecordsSchema=new Schema<RecordsDocument>(
	{
		title:String,
		content:String,
	},
	{ timestamps:true }
);

// export the new Schema so we could modify it using Node.js
export default mongoose.model<RecordsDocument>("Records", RecordsSchema);
