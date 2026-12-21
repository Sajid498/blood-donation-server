import type {Request,Response,NextFunction} from "express";
import jwt from "jsonwebtoken";
import {User} from "../models/User";
import {env} from "../config/env";
import {AppError} from "../utils/errors";
export async function requireAuth(req:Request,res:Response,next:NextFunction){
 try{
  const token=req.cookies?.lifeline_token || req.headers.authorization?.replace(/^Bearer\s+/i,"");
  if(!token)throw new AppError(401,"Please log in to continue.");
  const payload=jwt.verify(token,env.jwtSecret) as {id:string};
  const user=await User.findById(payload.id);
  if(!user)throw new AppError(401,"Account not found.");
  if(user.status==="blocked")throw new AppError(403,"Your account is blocked. Contact an administrator.");
  req.user=user;next();
 }catch(error){next(error instanceof AppError?error:new AppError(401,"Invalid or expired session."));}
}
export function allowRoles(...roles:Array<"donor"|"volunteer"|"admin">){
 return (req:Request,_res:Response,next:NextFunction)=>{if(!req.user||!roles.includes(req.user.role))return next(new AppError(403,"You do not have permission to perform this action."));next();};
}
