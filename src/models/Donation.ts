import mongoose,{Schema,Document,Types} from "mongoose";
export interface IDonation extends Document {
 requester:Types.ObjectId;requesterName:string;requesterEmail:string;recipientName:string;
 recipientDistrict:string;recipientUpazila:string;hospitalName:string;fullAddress:string;
 bloodGroup:string;donationDate:Date;donationTime:string;requestMessage:string;
 status:"pending"|"inprogress"|"done"|"canceled";donor?:Types.ObjectId;donorName?:string;donorEmail?:string;
 createdAt:Date;updatedAt:Date;
}
const schema=new Schema<IDonation>({
 requester:{type:Schema.Types.ObjectId,ref:"User",required:true,index:true},
 requesterName:{type:String,required:true},requesterEmail:{type:String,required:true},
 recipientName:{type:String,required:true,trim:true},recipientDistrict:{type:String,required:true},
 recipientUpazila:{type:String,required:true},hospitalName:{type:String,required:true},
 fullAddress:{type:String,required:true},bloodGroup:{type:String,required:true,enum:["A+","A-","B+","B-","AB+","AB-","O+","O-"]},
 donationDate:{type:Date,required:true},donationTime:{type:String,required:true},
 requestMessage:{type:String,required:true,maxlength:1500},
 status:{type:String,enum:["pending","inprogress","done","canceled"],default:"pending",index:true},
 donor:{type:Schema.Types.ObjectId,ref:"User"},donorName:String,donorEmail:String
},{timestamps:true});
schema.index({status:1,createdAt:-1});
export const Donation=mongoose.model<IDonation>("Donation",schema);
