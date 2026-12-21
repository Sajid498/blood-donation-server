import mongoose,{Schema} from "mongoose";
const schema=new Schema({name:{type:String,required:true},email:{type:String,required:true},message:{type:String,required:true,maxlength:3000}},{timestamps:true});
export const Contact=mongoose.model("Contact",schema);
