import mongoose,{Schema,Document} from "mongoose";
export interface IUser extends Document {
 name:string;email:string;passwordHash:string;avatar?:string;bloodGroup:string;
 district:string;upazila:string;role:"donor"|"volunteer"|"admin";status:"active"|"blocked";
 createdAt:Date;updatedAt:Date;
}
const schema=new Schema<IUser>({
 name:{type:String,required:true,trim:true,maxlength:90},
 email:{type:String,required:true,unique:true,lowercase:true,trim:true},
 passwordHash:{type:String,required:true,select:false},
 avatar:{type:String,default:""},
 bloodGroup:{type:String,required:true,enum:["A+","A-","B+","B-","AB+","AB-","O+","O-"]},
 district:{type:String,required:true},upazila:{type:String,required:true},
 role:{type:String,enum:["donor","volunteer","admin"],default:"donor"},
 status:{type:String,enum:["active","blocked"],default:"active"}
},{timestamps:true});
schema.index({bloodGroup:1,district:1,upazila:1,status:1});
export const User=mongoose.model<IUser>("User",schema);
