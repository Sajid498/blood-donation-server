import mongoose,{Schema,Document,Types} from "mongoose";
export interface IFund extends Document {user:Types.ObjectId;name:string;amount:number;currency:string;tranId:string;paymentStatus:"paid"|"pending"|"failed"|"cancelled";createdAt:Date}
const schema=new Schema<IFund>({
 user:{type:Schema.Types.ObjectId,ref:"User",required:true},name:{type:String,required:true},
 amount:{type:Number,required:true,min:100},currency:{type:String,default:"BDT"},
 tranId:{type:String,required:true,unique:true},paymentStatus:{type:String,enum:["paid","pending","failed","cancelled"],default:"pending"}
},{timestamps:true});
export const Fund=mongoose.model<IFund>("Fund",schema);
