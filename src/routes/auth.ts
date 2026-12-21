import {Router} from "express";import bcrypt from "bcryptjs";import jwt from "jsonwebtoken";import {z} from "zod";
import {User} from "../models/User";import {env} from "../config/env";import {requireAuth} from "../middleware/auth";import {asyncHandler} from "../utils/asyncHandler";import {AppError} from "../utils/errors";
const router=Router();
const schema=z.object({name:z.string().trim().min(2).max(90),email:z.string().email(),password:z.string().min(8),avatar:z.string().url().optional().or(z.literal("")),bloodGroup:z.enum(["A+","A-","B+","B-","AB+","AB-","O+","O-"]),district:z.string().min(2),upazila:z.string().min(2)});
function setCookie(res:any,userId:string){const token=jwt.sign({id:userId},env.jwtSecret,{expiresIn:env.jwtExpiresIn as any});res.cookie("lifeline_token",token,{httpOnly:true,secure:env.cookieSecure,sameSite:env.cookieSameSite,path:"/",maxAge:7*24*60*60*1000});}
const safeUser=(u:any)=>({_id:u._id,name:u.name,email:u.email,avatar:u.avatar,bloodGroup:u.bloodGroup,district:u.district,upazila:u.upazila,role:u.role,status:u.status});
router.post("/register",asyncHandler(async(req,res)=>{
 const parsed=schema.safeParse(req.body);if(!parsed.success)throw new AppError(400,parsed.error.issues[0].message);
 const data=parsed.data;const exists=await User.findOne({email:data.email.toLowerCase()});if(exists)throw new AppError(409,"An account with this email already exists.");
 const user=await User.create({...data,email:data.email.toLowerCase(),passwordHash:await bcrypt.hash(data.password,12),role:"donor",status:"active"});
 res.status(201).json({message:"Account created.",user:safeUser(user)});
}));
router.post("/login",asyncHandler(async(req,res)=>{
 const {email,password}=req.body||{};if(!email||!password)throw new AppError(400,"Email and password are required.");
 const user=await User.findOne({email:String(email).toLowerCase()}).select("+passwordHash");if(!user||!(await bcrypt.compare(password,user.passwordHash)))throw new AppError(401,"Invalid email or password.");
 if(user.status==="blocked")throw new AppError(403,"Your account is blocked. Contact an administrator.");
 setCookie(res,String(user._id));res.json({message:"Logged in.",user:safeUser(user)});
}));
router.get("/me",requireAuth,asyncHandler(async(req,res)=>res.json({user:safeUser(req.user)})));
router.post("/logout",(_req,res)=>{res.clearCookie("lifeline_token",{httpOnly:true,secure:env.cookieSecure,sameSite:env.cookieSameSite,path:"/"});res.json({message:"Logged out."});});
export default router;
