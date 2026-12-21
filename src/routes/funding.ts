import {Router} from "express";import {randomUUID} from "crypto";import {requireAuth} from "../middleware/auth";import {asyncHandler} from "../utils/asyncHandler";import {Fund} from "../models/Fund";import {AppError} from "../utils/errors";
const router=Router();
const gateway=()=>process.env.SSL_IS_LIVE==="true"?"https://securepay.sslcommerz.com":"https://sandbox.sslcommerz.com";
async function validateTransaction(valId:string,tranId:string,expectedAmount:number){
 const storeId=process.env.SSL_STORE_ID,storePassword=process.env.SSL_STORE_PASSWORD;
 if(!storeId||!storePassword)throw new AppError(503,"SSLCommerz is not configured.");
 const url=new URL("/validator/api/validationserverAPI.php",gateway());
 url.searchParams.set("val_id",valId);url.searchParams.set("store_id",storeId);url.searchParams.set("store_passwd",storePassword);url.searchParams.set("format","json");
 const response=await fetch(url);if(!response.ok)throw new AppError(502,"Could not validate payment with SSLCommerz.");
 const data:any=await response.json();
 if(data.status!=="VALID"&&data.status!=="VALIDATED")throw new AppError(400,"Payment has not been validated.");
 if(data.tran_id!==tranId||Math.round(Number(data.amount))!==Math.round(expectedAmount)||data.currency!=="BDT")throw new AppError(400,"Payment validation details do not match.");
 return data;
}
router.get("/",requireAuth,asyncHandler(async(_req,res)=>{const funds=await Fund.find({paymentStatus:"paid"}).sort({createdAt:-1}).limit(300);res.json({funds});}));
router.post("/checkout",requireAuth,asyncHandler(async(req,res)=>{
 const amount=Number(req.body?.amount);const phone=String(req.body?.phone||"").trim();
 if(!Number.isFinite(amount)||amount<100||amount>100000)throw new AppError(400,"Funding amount must be between BDT 100 and BDT 100,000.");
 if(!/^01[3-9]\\d{8}$/.test(phone))throw new AppError(400,"Enter a valid 11-digit Bangladesh mobile number.");
 const storeId=process.env.SSL_STORE_ID,storePassword=process.env.SSL_STORE_PASSWORD;
 if(!storeId||!storePassword)throw new AppError(503,"SSLCommerz is not configured. Add your sandbox credentials to the server environment.");
 const tranId=`LIFE-${randomUUID()}`;const apiBase=process.env.PUBLIC_API_URL||`http://localhost:${process.env.PORT||5000}`;
 const front=process.env.FRONTEND_URL||"http://localhost:3000";
 const params=new URLSearchParams({
  store_id:storeId,store_passwd:storePassword,total_amount:String(amount),currency:"BDT",tran_id:tranId,
  success_url:`${apiBase}/api/funding/success`,fail_url:`${apiBase}/api/funding/fail`,cancel_url:`${apiBase}/api/funding/cancel`,
  ipn_url:`${apiBase}/api/funding/ipn`,shipping_method:"NO",product_name:"Lifeline community contribution",
  product_category:"Donation",product_profile:"non-physical-goods",
  cus_name:req.user!.name,cus_email:req.user!.email,cus_add1:`${req.user!.upazila}, ${req.user!.district}`,cus_city:req.user!.district,cus_state:req.user!.district,cus_country:"Bangladesh",cus_phone:phone,
  value_a:String(req.user!._id),value_b:front
 });
 await Fund.create({user:req.user!._id,name:req.user!.name,amount,currency:"BDT",tranId,paymentStatus:"pending"});
 const response=await fetch(`${gateway()}/gwprocess/v4/api.php`,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:params});
 const data:any=await response.json();
 if(!response.ok||data.status!=="SUCCESS"||!data.GatewayPageURL){await Fund.findOneAndUpdate({tranId},{paymentStatus:"failed"});throw new AppError(502,data.failedreason||"SSLCommerz could not start the payment session.");}
 res.json({url:data.GatewayPageURL});
}));
async function callback(req:any,res:any,status:"success"|"fail"|"cancel"|"ipn"){
 const body={...req.query,...req.body};const tranId=String(body.tran_id||"");const front=process.env.FRONTEND_URL||"http://localhost:3000";
 const fund=await Fund.findOne({tranId});if(!fund)return res.redirect(`${front}/funding?payment=not-found`);
 if(status==="success"||status==="ipn"){
  try{const valId=String(body.val_id||"");if(!valId)throw new Error("Missing SSLCommerz validation ID.");await validateTransaction(valId,tranId,fund.amount);fund.paymentStatus="paid";await fund.save();return status==="ipn"?res.status(200).send("IPN validated"):res.redirect(`${front}/funding?payment=success`);}
  catch(error){console.error("SSLCommerz validation failed",error);return status==="ipn"?res.status(400).send("Payment validation failed"):res.redirect(`${front}/funding?payment=failed`);}
 }
 fund.paymentStatus=status==="fail"?"failed":"cancelled";await fund.save();return res.redirect(`${front}/funding?payment=${status==="fail"?"failed":"cancelled"}`);
}
router.all("/success",asyncHandler(async(req,res)=>callback(req,res,"success")));
router.all("/fail",asyncHandler(async(req,res)=>callback(req,res,"fail")));
router.all("/cancel",asyncHandler(async(req,res)=>callback(req,res,"cancel")));
router.all("/ipn",asyncHandler(async(req,res)=>callback(req,res,"ipn")));
export default router;
